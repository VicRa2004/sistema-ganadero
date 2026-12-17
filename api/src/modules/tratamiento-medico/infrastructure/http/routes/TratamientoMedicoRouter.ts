import { Hono } from "hono";
import { inject, injectable } from "tsyringe";
import type { AuthMiddleware } from "@/modules/auth/infrastructure/http/middlewares/authMiddleware";
import type { RequirePermissionMiddleware } from "@/modules/authorization/infrastructure/http/middlewares/RequirePermissionMiddleware";
import type { ActualizarTratamientoController } from "../controllers/ActualizarTratamientoController";
import type { EliminarTratamientoController } from "../controllers/EliminarTratamientoController";
import type { FinalizarTratamientoController } from "../controllers/FinalizarTratamientoController";
import type { ListarTratamientosController } from "../controllers/ListarTratamientosController";
import type { ListarTratamientosPorGanadoController } from "../controllers/ListarTratamientosPorGanadoController";
import type { ObtenerTratamientoController } from "../controllers/ObtenerTratamientoController";
import type { RecetarTratamientoController } from "../controllers/RecetarTratamientoController";
import type { RegistrarAplicacionDiariaController } from "../controllers/RegistrarAplicacionDiariaController";
import type { ListarAdjuntosTratamientoController } from "../controllers/ListarAdjuntosTratamientoController";
import type { AgregarAdjuntoTratamientoController } from "../controllers/AgregarAdjuntoTratamientoController";
import type { EliminarAdjuntoTratamientoController } from "../controllers/EliminarAdjuntoTratamientoController";

@injectable()
export class TratamientoMedicoRouter {
	public readonly router: Hono;

	constructor(
		@inject("AuthMiddleware")
		private readonly authMiddleware: AuthMiddleware,
		@inject("RequirePermissionMiddleware")
		private readonly requirePermissionMiddleware: RequirePermissionMiddleware,
		@inject("RecetarTratamientoController")
		private readonly recetarController: RecetarTratamientoController,
		@inject("RegistrarAplicacionDiariaController")
		private readonly registrarAplicacionController: RegistrarAplicacionDiariaController,
		@inject("FinalizarTratamientoController")
		private readonly finalizarController: FinalizarTratamientoController,
		@inject("ActualizarTratamientoController")
		private readonly actualizarController: ActualizarTratamientoController,
		@inject("ObtenerTratamientoController")
		private readonly obtenerController: ObtenerTratamientoController,
		@inject("ListarTratamientosController")
		private readonly listarController: ListarTratamientosController,
		@inject("ListarTratamientosPorGanadoController")
		private readonly listarPorGanadoController: ListarTratamientosPorGanadoController,
		@inject("EliminarTratamientoController")
		private readonly eliminarController: EliminarTratamientoController,
		@inject("ListarAdjuntosTratamientoController")
		private readonly listarAdjuntosTratamientoController: ListarAdjuntosTratamientoController,
		@inject("AgregarAdjuntoTratamientoController")
		private readonly agregarAdjuntoTratamientoController: AgregarAdjuntoTratamientoController,
		@inject("EliminarAdjuntoTratamientoController")
		private readonly eliminarAdjuntoTratamientoController: EliminarAdjuntoTratamientoController,
	) {
		this.router = new Hono();
		this.initRoutes();
	}

	private initRoutes() {
		this.router.use(this.authMiddleware.handleRancho);

		this.router.get(
			"/",
			this.requirePermissionMiddleware.handle("tratamientos-medicos", "read"),
			this.listarController.run.bind(this.listarController),
		);

		this.router.get(
			"/ganado/:ganadoId",
			this.requirePermissionMiddleware.handle("tratamientos-medicos", "read"),
			this.listarPorGanadoController.run.bind(this.listarPorGanadoController),
		);

		this.router.get(
			"/:id",
			this.requirePermissionMiddleware.handle("tratamientos-medicos", "read"),
			this.obtenerController.run.bind(this.obtenerController),
		);

		this.router.post(
			"/",
			this.requirePermissionMiddleware.handle("tratamientos-medicos", "create"),
			this.recetarController.run.bind(this.recetarController),
		);

		this.router.post(
			"/aplicacion",
			this.requirePermissionMiddleware.handle("tratamientos-medicos", "update"),
			this.registrarAplicacionController.run.bind(
				this.registrarAplicacionController,
			),
		);

		this.router.patch(
			"/:id/finalizar",
			this.requirePermissionMiddleware.handle("tratamientos-medicos", "update"),
			this.finalizarController.run.bind(this.finalizarController),
		);

		this.router.put(
			"/:id",
			this.requirePermissionMiddleware.handle("tratamientos-medicos", "update"),
			this.actualizarController.run.bind(this.actualizarController),
		);

		this.router.delete(
			"/:id",
			this.requirePermissionMiddleware.handle("tratamientos-medicos", "delete"),
			this.eliminarController.run.bind(this.eliminarController),
		);

		this.router.get(
			"/:id/adjuntos",
			this.requirePermissionMiddleware.handle("tratamientos-medicos", "read"),
			this.listarAdjuntosTratamientoController.run.bind(
				this.listarAdjuntosTratamientoController,
			),
		);

		this.router.post(
			"/:id/adjuntos",
			this.requirePermissionMiddleware.handle("tratamientos-medicos", "update"),
			this.agregarAdjuntoTratamientoController.run.bind(
				this.agregarAdjuntoTratamientoController,
			),
		);

		this.router.delete(
			"/:id/adjuntos/:adjuntoId",
			this.requirePermissionMiddleware.handle("tratamientos-medicos", "update"),
			this.eliminarAdjuntoTratamientoController.run.bind(
				this.eliminarAdjuntoTratamientoController,
			),
		);
	}
}
