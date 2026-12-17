import { errorResponse } from "@/core/shared/infrastructure/http/errorResponses";
import type { Context, Next } from "hono";
import type { AuthUser } from "@/core/shared/infrastructure/http/context";
import { injectable, inject } from "tsyringe";
import { env } from "@/core/config/env";
import type { JwtService } from "../../service/JwtService";
import { logger } from "@/core/config/logger";
import type { OrganizacionRepository } from "@/core/organizacion/domain/repository/OrganizacionRepository";

/** Rancho activo elegido por el cliente. Es solo una petición: se valida contra la membresía. */
export const CABECERA_RANCHO = "X-Organizacion-Id";

/** `details.motivo` de los errores de rancho, para que el cliente recargue su lista de ranchos. */
const ERROR_RANCHO = { motivo: "RANCHO" };

/**
 * Middleware de autenticación mediante JWT.
 * Intercepta la petición para validar la existencia y validez de un token Bearer.
 * Si el token es válido, inyecta los datos del usuario decodificados en el contexto de Hono.
 *
 * @example
 * app.use("/api/*", authMiddleware.handle);
 * app.get("/api/perfil", authMiddleware.handle, controller.run.bind(controller));
 */
@injectable()
export class AuthMiddleware {
	constructor(
		@inject("JwtService")
		private readonly jwtService: JwtService,
		@inject("OrganizacionRepository")
		private readonly organizaciones: OrganizacionRepository,
	) {}

	/**
	 * Solo exige sesión. Para rutas de la propia cuenta o de la plataforma; las de negocio
	 * deben usar `handleRancho`.
	 *
	 * @returns Respuesta 401 si falla, o cede el control con `await next()`.
	 */
	handle = async (c: Context, next: Next): Promise<Response | void> => {
		const rechazo = this.autenticar(c);
		if (rechazo) return rechazo;
		await next(); // Siempre debe llevar await en Hono
	};

	/**
	 * Exige sesión y un rancho activo del que la cuenta sea miembro. La membresía se consulta
	 * en la BD en cada petición: expulsar a alguien o desactivar su cuenta corta el acceso al momento.
	 */
	handleRancho = (c: Context, next: Next): Promise<Response | void> =>
		this.conRancho(c, next, false);

	/** Como `handleRancho`, pero el ADMIN de la plataforma pasa sin rancho (consultas globales). */
	handleRanchoOPlataforma = (
		c: Context,
		next: Next,
	): Promise<Response | void> => this.conRancho(c, next, true);

	private async conRancho(
		c: Context,
		next: Next,
		adminSinRancho: boolean,
	): Promise<Response | void> {
		const rechazo = this.autenticar(c);
		if (rechazo) return rechazo;

		const user = c.get("user");
		const acceso = await this.organizaciones.obtenerAcceso(user.id);
		if (!acceso?.activo) {
			return errorResponse(c, 401, "La cuenta no existe o está desactivada");
		}
		// El rol del JWT puede estar desfasado: manda el de la BD
		const role = acceso.esAdminPlataforma ? "ADMIN" : "USER";
		if (adminSinRancho && acceso.esAdminPlataforma) {
			c.set("user", { ...user, role, organizacionId: undefined });
			await next();
			return;
		}

		const ids = acceso.organizacionIds;
		const cabecera = c.req.header(CABECERA_RANCHO);
		if (!cabecera && ids.length > 1) {
			return errorResponse(
				c,
				400,
				`Perteneces a varios ranchos: indica cuál en ${CABECERA_RANCHO}`,
				ERROR_RANCHO,
			);
		}
		const organizacionId = cabecera
			? ids.find((id) => String(id) === cabecera)
			: ids[0];
		if (organizacionId === undefined) {
			return errorResponse(
				c,
				403,
				ids.length === 0
					? "Tu cuenta no pertenece a ningún rancho"
					: "No tienes acceso a ese rancho",
				ERROR_RANCHO,
			);
		}

		c.set("user", { ...user, role, organizacionId });
		await next();
	}

	/** Valida el Bearer y guarda el usuario en el contexto. Devuelve la respuesta 401 si falla. */
	private autenticar(c: Context): Response | null {
		// En Hono, los headers se obtienen a través de c.req.header()
		const authHeader = c.req.header("Authorization");

		if (!authHeader?.startsWith("Bearer ")) {
			return errorResponse(
				c,
				401,
				"No se proporcionó un token de autenticación",
			);
		}

		const token = authHeader.split(" ")[1];

		if (!token) {
			return errorResponse(c, 401, "Token inválido");
		}

		let decoded: unknown;
		try {
			decoded = this.jwtService.verifyToken(token);
		} catch (error) {
			// Un token inválido o expirado es un caso normal; solo se anota en desarrollo
			if (env.NODE_ENV === "dev") {
				logger.debug(
					`Token rechazado: ${error instanceof Error ? error.message : "desconocido"}`,
				);
			}

			return errorResponse(c, 401, "Token inválido o expirado");
		}

		// Un JWT válido pero sin la forma esperada no identifica a ningún usuario
		if (
			typeof decoded === "string" ||
			typeof (decoded as { id?: unknown })?.id !== "number"
		) {
			return errorResponse(c, 401, "Token inválido");
		}

		// En lugar de mutar req (ej. req.user), en Hono guardamos datos en el contexto
		// usando c.set() para que otros middlewares/controladores puedan leerlo con c.get()
		c.set("user", decoded as AuthUser);
		return null;
	}
}
