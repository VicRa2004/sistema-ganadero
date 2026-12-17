import { Hono } from "hono";
import { inject, injectable } from "tsyringe";
import { rateLimit } from "@/core/shared/infrastructure/http/rateLimit";
import type { AuthMiddleware } from "@/modules/auth/infrastructure/http/middlewares/authMiddleware";
import type {
	AceptarInvitacionController,
	InvitarMiembroController,
	ListarInvitacionesController,
	RevocarInvitacionController,
} from "../controllers/InvitacionControllers";
import type {
	CambiarRolMiembroController,
	ExpulsarMiembroController,
	ListarMiembrosController,
} from "../controllers/MiembroControllers";
import type {
	CrearRanchoController,
	ListarMisRanchosController,
	ListarRanchosController,
} from "../controllers/RanchoControllers";

@injectable()
export class OrganizacionRouter {
	public readonly router: Hono;

	constructor(
		@inject("AuthMiddleware")
		private readonly auth: AuthMiddleware,
		@inject("ListarMisRanchosController")
		private readonly misRanchos: ListarMisRanchosController,
		@inject("ListarRanchosController")
		private readonly listarRanchos: ListarRanchosController,
		@inject("CrearRanchoController")
		private readonly crearRancho: CrearRanchoController,
		@inject("ListarMiembrosController")
		private readonly listarMiembros: ListarMiembrosController,
		@inject("CambiarRolMiembroController")
		private readonly cambiarRol: CambiarRolMiembroController,
		@inject("ExpulsarMiembroController")
		private readonly expulsar: ExpulsarMiembroController,
		@inject("ListarInvitacionesController")
		private readonly listarInvitaciones: ListarInvitacionesController,
		@inject("InvitarMiembroController")
		private readonly invitar: InvitarMiembroController,
		@inject("RevocarInvitacionController")
		private readonly revocarInvitacion: RevocarInvitacionController,
		@inject("AceptarInvitacionController")
		private readonly aceptarInvitacion: AceptarInvitacionController,
	) {
		this.router = new Hono();
		this.initRoutes();
	}

	private initRoutes() {
		// Evita usar las invitaciones para enviar spam: 30 por usuario cada hora
		const invitacionesPorUsuario = rateLimit({
			windowMs: 60 * 60 * 1000,
			max: 30,
			message: "Demasiadas invitaciones, inténtalo más tarde",
			keyGenerator: (c) => `invitar:${c.get("user")?.id ?? "anon"}`,
		});

		/**
		 * @openapi
		 * /api/organizaciones:
		 *   get:
		 *     tags: [Ranchos]
		 *     summary: Ranchos de la cuenta, con su rol
		 *     description: >
		 *       Las rutas de negocio reciben el rancho activo en la cabecera `X-Organizacion-Id` y lo
		 *       validan contra la membresía en cada petición. Sin cabecera se usa el único rancho de la
		 *       cuenta; si tiene varios, responden 400.
		 *     responses:
		 *       200:
		 *         description: Lista de ranchos
		 *   post:
		 *     tags: [Ranchos]
		 *     summary: Da de alta un rancho con su dueño (solo ADMIN de la plataforma)
		 *     responses:
		 *       201:
		 *         description: Rancho creado. Si el dueño no tenía cuenta se le envía un correo para elegir contraseña.
		 *       403:
		 *         description: No es ADMIN de la plataforma
		 */
		this.router.get("/", this.auth.handle, this.misRanchos.run);
		this.router.post("/", this.auth.handle, this.crearRancho.run);

		/**
		 * @openapi
		 * /api/organizaciones/todas:
		 *   get:
		 *     tags: [Ranchos]
		 *     summary: Todos los ranchos (solo ADMIN de la plataforma)
		 *     responses:
		 *       200:
		 *         description: Página de ranchos con sus dueños y número de miembros
		 */
		this.router.get("/todas", this.auth.handle, this.listarRanchos.run);

		/**
		 * @openapi
		 * /api/organizaciones/invitaciones/aceptar:
		 *   post:
		 *     tags: [Ranchos]
		 *     summary: Acepta una invitación con la cuenta que tiene la sesión iniciada
		 *     responses:
		 *       200:
		 *         description: Id del rancho al que se unió
		 *       400:
		 *         description: Invitación inválida, usada o caducada
		 *       403:
		 *         description: La invitación es para otro correo
		 */
		this.router.post(
			"/invitaciones/aceptar",
			this.auth.handle,
			this.aceptarInvitacion.run,
		);

		/**
		 * @openapi
		 * /api/organizaciones/miembros:
		 *   get:
		 *     tags: [Ranchos]
		 *     summary: Miembros del rancho activo (dueños y admins)
		 *     responses:
		 *       200:
		 *         description: Lista de miembros
		 */
		this.router.get(
			"/miembros",
			this.auth.handleRancho,
			this.listarMiembros.run,
		);

		/**
		 * @openapi
		 * /api/organizaciones/miembros/{id}:
		 *   patch:
		 *     tags: [Ranchos]
		 *     summary: Cambia el rol de un miembro (solo un dueño puede tocar a otro dueño)
		 *     responses:
		 *       204:
		 *         description: Rol cambiado
		 *       409:
		 *         description: El rancho se quedaría sin dueño
		 *   delete:
		 *     tags: [Ranchos]
		 *     summary: Expulsa a un miembro; pierde el acceso de inmediato
		 *     responses:
		 *       204:
		 *         description: Miembro expulsado
		 *       409:
		 *         description: El rancho se quedaría sin dueño
		 */
		this.router.patch(
			"/miembros/:id",
			this.auth.handleRancho,
			this.cambiarRol.run,
		);
		this.router.delete(
			"/miembros/:id",
			this.auth.handleRancho,
			this.expulsar.run,
		);

		/**
		 * @openapi
		 * /api/organizaciones/invitaciones:
		 *   get:
		 *     tags: [Ranchos]
		 *     summary: Invitaciones pendientes del rancho activo
		 *     responses:
		 *       200:
		 *         description: Lista de invitaciones (sin el token)
		 *   post:
		 *     tags: [Ranchos]
		 *     summary: Invita a un correo con un rol; el enlace vale 7 días y un solo uso
		 *     responses:
		 *       201:
		 *         description: Invitación enviada
		 *       409:
		 *         description: Ya es miembro
		 */
		this.router.get(
			"/invitaciones",
			this.auth.handleRancho,
			this.listarInvitaciones.run,
		);
		this.router.post(
			"/invitaciones",
			this.auth.handleRancho,
			invitacionesPorUsuario,
			this.invitar.run,
		);

		/**
		 * @openapi
		 * /api/organizaciones/invitaciones/{id}:
		 *   delete:
		 *     tags: [Ranchos]
		 *     summary: Revoca una invitación pendiente
		 *     responses:
		 *       204:
		 *         description: Invitación revocada
		 */
		this.router.delete(
			"/invitaciones/:id",
			this.auth.handleRancho,
			this.revocarInvitacion.run,
		);
	}
}
