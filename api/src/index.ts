import "reflect-metadata";
import { app } from "@/core/shared/infrastructure/http/server";
import { container } from "@/core/shared/infrastructure/di/container";
import type { RefreshTokenRepository } from "@/modules/auth/domain/repository/RefreshTokenRepository";
import type { TokenEmailRepository } from "@/modules/auth/domain/repository/TokenEmailRepository";
import type { OutboxEventPublisher } from "@/core/notificacion/domain/events/SaludEvents";
import type { PurgarPapeleraUseCase } from "@/core/papelera/application/useCases/PapeleraUseCases";
import type { EvaluarAlertasSanitariasUseCase } from "@/modules/salud/application/useCases/EvaluarAlertasSanitariasUseCase";
import { env } from "./core/config/env";
import { logger } from "./core/config/logger";
import { prisma } from "./core/config/prisma";
import {
	cerrarMonitoreo,
	iniciarMonitoreo,
} from "@/core/shared/infrastructure/monitoreo";

iniciarMonitoreo(env.SENTRY_DSN, env.NODE_ENV);

const server = Bun.serve({
	hostname: env.HOST,
	port: env.PORT,
	fetch: app.fetch,
});

logger.info(`Servidor listo en ${server.url} (entorno: ${env.NODE_ENV})`);

// Limpieza periódica de tokens expirados (refresh tokens y enlaces de correo)
const LIMPIEZA_TOKENS_MS = 6 * 60 * 60 * 1000;
const limpiarTokensExpirados = async () => {
	try {
		await container
			.resolve<RefreshTokenRepository>("RefreshTokenRepository")
			.deleteExpired();
		await container
			.resolve<TokenEmailRepository>("TokenEmailRepository")
			.deleteExpired?.();
	} catch (error) {
		logger.error("Error al limpiar tokens expirados", error);
	}
};

// Reintento periódico de eventos pendientes en el outbox
const REINTENTO_OUTBOX_MS = 5 * 60 * 1000;
const reprocesarOutbox = () =>
	container
		.resolve<OutboxEventPublisher>("OutboxEventPublisher")
		.reprocesarPendientes()
		.catch((error) => logger.error("Error al reprocesar outbox", error));

// Evaluación diaria de salud y recordatorios (stock bajo, caducidades, tratamientos, planes)
const EVALUACION_SALUD_MS = 24 * 60 * 60 * 1000;
const ejecutarEvaluacionSalud = () =>
	container
		.resolve<EvaluarAlertasSanitariasUseCase>("EvaluarAlertasSanitariasUseCase")
		.run()
		.then((res) =>
			logger.info(
				`Evaluación sanitaria completada: ${res.eventosEmitidos} evento(s), ${res.sesionesGeneradasPorPlanes} sesión(es) generada(s)`,
			),
		)
		.catch((error) =>
			logger.error("Error en evaluación diaria de salud", error),
		);

// Purga diaria de la papelera y de registros antiguos del outbox
const purgarPapelera = async () => {
	try {
		const res = await container
			.resolve<PurgarPapeleraUseCase>("PurgarPapeleraUseCase")
			.run();
		const outboxPurgados =
			(await container
				.resolve<OutboxEventPublisher>("OutboxEventPublisher")
				.purgarProcesados?.()) ?? 0;
		logger.info(
			`Purga diaria: papelera ${res.eliminados} eliminado(s), ${res.conservados} conservado(s); outbox ${outboxPurgados} purgado(s)`,
		);
	} catch (error) {
		logger.error("Error en la purga diaria", error);
	}
};

if (env.NODE_ENV !== "test") {
	limpiarTokensExpirados();
	setInterval(limpiarTokensExpirados, LIMPIEZA_TOKENS_MS).unref();

	setInterval(reprocesarOutbox, REINTENTO_OUTBOX_MS).unref();

	setTimeout(ejecutarEvaluacionSalud, 10_000).unref();
	setInterval(ejecutarEvaluacionSalud, EVALUACION_SALUD_MS).unref();

	setTimeout(purgarPapelera, 60_000).unref();
	setInterval(purgarPapelera, EVALUACION_SALUD_MS).unref();
}

let apagando = false;
const apagarServidor = async (signal: string) => {
	if (apagando) return;
	apagando = true;
	logger.info(`Recibida señal ${signal}, cerrando servidor de forma segura...`);
	try {
		await server.stop();
		await prisma.$disconnect();
		await cerrarMonitoreo();
	} catch (error) {
		logger.error("Error durante el cierre del servidor", error);
	} finally {
		process.exit(0);
	}
};

process.on("SIGTERM", () => void apagarServidor("SIGTERM"));
process.on("SIGINT", () => void apagarServidor("SIGINT"));
