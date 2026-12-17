import path from "node:path";
import { toStatusCode } from "./context";
import { existsSync } from "node:fs";
import { Hono } from "hono";
import type { Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { requestId } from "hono/request-id";
import { logger } from "hono/logger";
import { serveStatic } from "hono/bun";
import { secureHeaders } from "hono/secure-headers";
import { swaggerUI } from "@hono/swagger-ui";
import { env } from "@/core/config/env";
import { logger as appLogger } from "@/core/config/logger";
import { prisma } from "@/core/config/prisma";
import { reportarError } from "@/core/shared/infrastructure/monitoreo";
import { S3ImageStorageService } from "@/core/shared/infrastructure/libs/S3ImageStorageService";
import { swaggerSpec } from "@/core/config/swagger";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import {
	BODY_TOO_LARGE_MESSAGE,
	errorResponse,
	internalErrorResponse,
	mapPrismaError,
} from "@/core/shared/infrastructure/http/errorResponses";

import { container } from "@/core/shared/infrastructure/di/container";
import { UserRouter } from "@/core/user/infrastructure/http/routes/UserRouter";
import { AuthRouter } from "@/modules/auth/infrastructure/http/routes/AuthRouter";
import { PermissionRouter } from "@/modules/authorization/infrastructure/http/routes/PermissionRouter";
import { RazaRouter } from "@/modules/raza/infrastructure/http/routes/RazaRouter";
import { PropietarioRouter } from "@/modules/propietario/infrastructure/http/routes/PropietarioRouter";
import { InsumoRouter } from "@/modules/inventario-insumos/infrastructure/http/routes/InsumoRouter";
import { TerrenoRouter } from "@/modules/terreno/infrastructure/http/routes/TerrenoRouter";
import { GanadoRouter } from "@/modules/ganado/infrastructure/http/routes/GanadoRouter";
import { VeterinarioRouter } from "@/modules/veterinario/infrastructure/http/routes/VeterinarioRouter";
import { SesionSanitariaRouter } from "@/modules/sesion-sanitaria/infrastructure/http/routes/SesionSanitariaRouter";
import { TratamientoMedicoRouter } from "@/modules/tratamiento-medico/infrastructure/http/routes/TratamientoMedicoRouter";
import { NotificacionRouter } from "@/core/notificacion/infrastructure/http/routes/NotificacionRouter";
import { SaludRouter } from "@/modules/salud/infrastructure/http/routes/SaludRouter";
import { DashboardRouter } from "@/modules/dashboard/infrastructure/http/routes/DashboardRouter";
import { ReproduccionRouter } from "@/modules/reproduccion/infrastructure/http/routes/ReproduccionRouter";
import { LoteRouter } from "@/modules/lote/infrastructure/http/routes/LoteRouter";
import { AlimentacionRouter } from "@/modules/alimentacion/infrastructure/http/routes/AlimentacionRouter";
import { ComercialRouter } from "@/modules/comercial/infrastructure/http/routes/ComercialRouter";
import { AuditoriaRouter } from "@/core/auditoria/infrastructure/http/routes/AuditoriaRouter";
import { AuditMiddleware } from "@/core/auditoria/infrastructure/http/middlewares/AuditMiddleware";
import { OrganizacionRouter } from "@/core/organizacion/infrastructure/http/routes/OrganizacionRouter";
import { PapeleraRouter } from "@/core/papelera/infrastructure/http/routes/PapeleraRouter";

const app = new Hono();

// 1. Middlewares Nativos (Reemplazan a helmet, morgan y cors)
app.use("*", secureHeaders({ crossOriginResourcePolicy: "cross-origin" }));
app.use(
	"*",
	cors({
		// Lista blanca (CORS_ORIGINS). Vacía = no se emiten cabeceras CORS (solo mismo origen).
		origin: (origin) => (env.CORS_ORIGINS.includes(origin) ? origin : null),
		exposeHeaders: ["X-Request-Id"],
		credentials: true,
	}),
);
app.use("*", requestId());
app.use("*", logger());
app.use("/api/*", container.resolve(AuditMiddleware).handle);

// Límite de tamaño del body: pequeño para JSON y mayor solo para multipart (imágenes)
const onBodyTooLarge = (c: Context) =>
	errorResponse(c, 413, BODY_TOO_LARGE_MESSAGE);
const limiteJson = bodyLimit({
	maxSize: env.BODY_MAX_SIZE,
	onError: onBodyTooLarge,
});
// Imagen máxima + margen para el resto de campos del formulario
const limiteMultipart = bodyLimit({
	maxSize: env.UPLOAD_MAX_SIZE + 1024 * 1024,
	onError: onBodyTooLarge,
});
app.use("*", (c, next) =>
	c.req.header("content-type")?.toLowerCase().startsWith("multipart/form-data")
		? limiteMultipart(c, next)
		: limiteJson(c, next),
);

// Servir la carpeta de subidas (uploads) de manera estática.
// Los archivos subidos nunca deben ejecutarse ni interpretarse como documentos HTML/JS.
app.use("/uploads/*", async (c, next) => {
	await next();
	c.header("X-Content-Type-Options", "nosniff");
	const esPdf = c.req.path.toLowerCase().endsWith(".pdf");
	c.header(
		"Content-Security-Policy",
		esPdf
			? "default-src 'none'; object-src 'self'; frame-ancestors 'self'"
			: "default-src 'none'; img-src 'self'; sandbox",
	);
});
if (env.STORAGE_DRIVER === "s3") {
	// Las imágenes viven en el bucket: se redirige a su URL pública o firmada
	const s3Storage = container.resolve(S3ImageStorageService);
	app.get("/uploads/*", (c) => {
		let decodedPath: string;
		try {
			decodedPath = decodeURIComponent(c.req.path);
		} catch {
			return c.text("Bad Request", 400);
		}
		const url = s3Storage.urlDe(decodedPath);
		return url ? c.redirect(url, 302) : c.text("Not Found", 404);
	});
} else {
	app.use("/uploads/*", serveStatic({ root: "./" }));
}

// Nota: express.json() desaparece. Hono procesa el JSON automáticamente
// cuando llamas a c.req.json() en tus controladores.

// 2. Documentación de la API (Swagger)
// Solo fuera de producción, o si se activa explícitamente con ENABLE_API_DOCS=true
const isProd = env.isProd;
if (env.ENABLE_API_DOCS ?? !isProd) {
	// Hono necesita que expongas el JSON y luego le digas a la UI dónde leerlo
	app.get("/api-docs.json", (c) => c.json(swaggerSpec));
	app.get("/api-docs", swaggerUI({ url: "/api-docs.json" }));
}

// Liveness para HEALTHCHECK de Docker y balanceadores (no consulta la base de datos)
app.get("/health", (c) => c.json({ status: "ok" }));

// Readiness: además del proceso, comprueba que la base de datos responde
app.get("/ready", async (c) => {
	try {
		await prisma.$queryRaw`SELECT 1`;
		return c.json({ status: "ok" });
	} catch (error) {
		appLogger.error("Readiness: la base de datos no responde", error);
		return c.json({ status: "unavailable" }, 503);
	}
});

// 3. Resolución de dependencias (TSyringe sigue intacto)
const userRouter = container.resolve(UserRouter);
const authRouter = container.resolve(AuthRouter);
const permissionRouter = container.resolve(PermissionRouter);
const razaRouter = container.resolve(RazaRouter);
const propietarioRouter = container.resolve(PropietarioRouter);
const insumoRouter = container.resolve(InsumoRouter);
const terrenoRouter = container.resolve(TerrenoRouter);
const ganadoRouter = container.resolve(GanadoRouter);
const veterinarioRouter = container.resolve(VeterinarioRouter);
const sesionSanitariaRouter = container.resolve(SesionSanitariaRouter);
const tratamientoMedicoRouter = container.resolve(TratamientoMedicoRouter);
const notificacionRouter = container.resolve(NotificacionRouter);
const saludRouter = container.resolve(SaludRouter);
const dashboardRouter = container.resolve(DashboardRouter);
const reproduccionRouter = container.resolve(ReproduccionRouter);
const loteRouter = container.resolve(LoteRouter);
const alimentacionRouter = container.resolve(AlimentacionRouter);
const comercialRouter = container.resolve(ComercialRouter);
const auditoriaRouter = container.resolve(AuditoriaRouter);
const papeleraRouter = container.resolve(PapeleraRouter);
const organizacionRouter = container.resolve(OrganizacionRouter);

// 4. Registro de rutas
// En Hono se usa .route() en lugar de .use() para anidar otros routers
app.route("/api/users", userRouter.router);
app.route("/api/auth", authRouter.router);
app.route("/api/permissions", permissionRouter.router);
app.route("/api/razas", razaRouter.router);
app.route("/api/propietarios", propietarioRouter.router);
app.route("/api/insumos", insumoRouter.router);
app.route("/api/terrenos", terrenoRouter.router);
app.route("/api/ganado", ganadoRouter.router);
app.route("/api/veterinarios", veterinarioRouter.router);
app.route("/api/sesiones-sanitarias", sesionSanitariaRouter.router);
app.route("/api/tratamientos-medicos", tratamientoMedicoRouter.router);
app.route("/api/notificaciones", notificacionRouter.router);
app.route("/api/salud", saludRouter.router);
app.route("/api/dashboard", dashboardRouter.router);
app.route("/api/reproduccion", reproduccionRouter.router);
app.route("/api/lotes", loteRouter.router);
app.route("/api/alimentacion", alimentacionRouter.router);
app.route("/api/comercial", comercialRouter.router);
app.route("/api/auditoria", auditoriaRouter.router);
app.route("/api/papelera", papeleraRouter.router);
app.route("/api/organizaciones", organizacionRouter.router);

// 5. Servir Frontend (Vite SPA) en producción
const distPath = existsSync(path.resolve(process.cwd(), "web/dist"))
	? path.resolve(process.cwd(), "web/dist")
	: path.resolve(process.cwd(), "../web/dist");

if (isProd && existsSync(distPath)) {
	const relativeDistPath = path.relative(process.cwd(), distPath);
	const relativeIndexPath = path.relative(
		process.cwd(),
		path.resolve(distPath, "index.html"),
	);

	app.use("/*", serveStatic({ root: relativeDistPath }));
	app.get("*", async (c, next) => {
		const reqPath = c.req.path;
		if (
			reqPath.startsWith("/api/") ||
			reqPath.startsWith("/uploads/") ||
			reqPath.startsWith("/api-docs") ||
			reqPath.includes(".")
		) {
			return c.text("Not Found", 404);
		}
		return serveStatic({ path: relativeIndexPath })(c, next);
	});
}

// 6. Global Error Handler
app.onError((err, c) => {
	// Errores HTTP controlados por Hono (p. ej. bodyLimit) ya traen su respuesta
	if (err instanceof HTTPException) {
		if (err.status >= 500) {
			reportarError(err, {
				requestId: c.get("requestId") as string | undefined,
				usuarioId: c.get("user")?.id,
			});
		}
		return err.getResponse();
	}

	if (err instanceof BaseError) {
		const status = toStatusCode(err.code);
		if (status >= 500) {
			reportarError(err, {
				requestId: c.get("requestId") as string | undefined,
				usuarioId: c.get("user")?.id,
			});
		}
		return errorResponse(c, status, err.message);
	}

	const prismaError = mapPrismaError(err);
	if (prismaError) {
		return errorResponse(c, prismaError.status, prismaError.message);
	}

	return internalErrorResponse(c, err);
});

export { app };
