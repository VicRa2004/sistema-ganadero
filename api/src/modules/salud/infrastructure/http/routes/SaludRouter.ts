import { Hono } from "hono";
import { inject, injectable } from "tsyringe";
import { env } from "@/core/config/env";
import { rateLimit } from "@/core/shared/infrastructure/http/rateLimit";
import type { AuthMiddleware } from "@/modules/auth/infrastructure/http/middlewares/authMiddleware";
import type { RequirePermissionMiddleware } from "@/modules/authorization/infrastructure/http/middlewares/RequirePermissionMiddleware";
import type { EvaluarAlertasSanitariasController } from "../controllers/EvaluarAlertasSanitariasController";

@injectable()
export class SaludRouter {
	public readonly router: Hono;

	constructor(
		@inject("AuthMiddleware")
		private readonly authMiddleware: AuthMiddleware,
		@inject("RequirePermissionMiddleware")
		private readonly requirePermission: RequirePermissionMiddleware,
		@inject("EvaluarAlertasSanitariasController")
		private readonly evaluarController: EvaluarAlertasSanitariasController,
	) {
		this.router = new Hono();
		this.router.use(this.authMiddleware.handleRancho);
		const evaluarLimit = rateLimit({
			windowMs: 60 * 1000,
			max: env.NODE_ENV === "test" ? 1000 : 10,
			keyGenerator: (c) => `salud-evaluar:${c.get("user")?.id ?? "anon"}`,
		});
		this.router.post(
			"/evaluar-alertas",
			this.requirePermission.handle("sesiones-sanitarias", "read"),
			evaluarLimit,
			this.evaluarController.run.bind(this.evaluarController),
		);
	}
}
