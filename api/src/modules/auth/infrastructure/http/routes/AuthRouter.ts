import { Hono } from "hono";
import { inject, injectable } from "tsyringe";
import type { ConsultarInvitacionController } from "@/core/organizacion/infrastructure/http/controllers/InvitacionControllers";
import {
	getClientIp,
	rateLimit,
} from "@/core/shared/infrastructure/http/rateLimit";

import type { LoginController } from "../controllers/LoginController";
import type { RegisterController } from "../controllers/RegisterController";
import type { RefreshTokenController } from "../controllers/RefreshTokenController";
import type { LogoutController } from "../controllers/LogoutController";
import type { ChangePasswordController } from "../controllers/ChangePasswordController";
import type { UpdateProfileController } from "../controllers/UpdateProfileController";
import type { AuthMiddleware } from "../middlewares/authMiddleware";
import type { VerificarEmailController } from "../controllers/VerificarEmailController";
import type { SolicitarRecuperacionController } from "../controllers/SolicitarRecuperacionController";
import type { RestablecerPasswordController } from "../controllers/RestablecerPasswordController";
import type { VerificarDosFactoresController } from "../controllers/VerificarDosFactoresController";
import type { ConfigurarDosFactoresController } from "../controllers/ConfigurarDosFactoresController";
import type { ActivarDosFactoresController } from "../controllers/ActivarDosFactoresController";
import type { EstadoDosFactoresController } from "../controllers/EstadoDosFactoresController";
import type { ListarSesionesController } from "../controllers/ListarSesionesController";
import type { RevocarSesionController } from "../controllers/RevocarSesionController";

@injectable()
export class AuthRouter {
	public readonly router: Hono;

	constructor(
		@inject("LoginController")
		private readonly loginController: LoginController,
		@inject("RegisterController")
		private readonly registerController: RegisterController,
		@inject("RefreshTokenController")
		private readonly refreshTokenController: RefreshTokenController,
		@inject("LogoutController")
		private readonly logoutController: LogoutController,
		@inject("ChangePasswordController")
		private readonly changePasswordController: ChangePasswordController,
		@inject("UpdateProfileController")
		private readonly updateProfileController: UpdateProfileController,
		@inject("AuthMiddleware")
		private readonly authMiddleware: AuthMiddleware,
		@inject("VerificarEmailController")
		private readonly verificarEmailController: VerificarEmailController,
		@inject("SolicitarRecuperacionController")
		private readonly solicitarRecuperacionController: SolicitarRecuperacionController,
		@inject("RestablecerPasswordController")
		private readonly restablecerPasswordController: RestablecerPasswordController,
		@inject("VerificarDosFactoresController")
		private readonly verificarDosFactoresController: VerificarDosFactoresController,
		@inject("ConfigurarDosFactoresController")
		private readonly configurarDosFactoresController: ConfigurarDosFactoresController,
		@inject("ActivarDosFactoresController")
		private readonly activarDosFactoresController: ActivarDosFactoresController,
		@inject("EstadoDosFactoresController")
		private readonly estadoDosFactoresController: EstadoDosFactoresController,
		@inject("ListarSesionesController")
		private readonly listarSesionesController: ListarSesionesController,
		@inject("RevocarSesionController")
		private readonly revocarSesionController: RevocarSesionController,
		@inject("ConsultarInvitacionController")
		private readonly consultarInvitacionController: ConsultarInvitacionController,
	) {
		this.router = new Hono();
		this.initRoutes();
	}

	private initRoutes() {
		const QUINCE_MINUTOS = 15 * 60 * 1000;
		const UNA_HORA = 60 * 60 * 1000;

		// Login: 5 intentos fallidos por IP + email y 20 por IP cada 15 minutos
		const loginPorCuenta = rateLimit({
			windowMs: QUINCE_MINUTOS,
			max: 5,
			skipSuccessfulRequests: true,
			message: "Demasiados intentos de inicio de sesión, inténtalo más tarde",
			keyGenerator: async (c) => {
				const body = await c.req.json().catch(() => null);
				const email =
					typeof body?.email === "string"
						? body.email.trim().toLowerCase()
						: "";
				return `${getClientIp(c)}:${email}`;
			},
		});
		const loginPorIp = rateLimit({
			windowMs: QUINCE_MINUTOS,
			max: 20,
			skipSuccessfulRequests: true,
			message: "Demasiados intentos de inicio de sesión, inténtalo más tarde",
		});
		// Registro con invitación: 10 intentos fallidos por IP cada hora
		const registroPorIp = rateLimit({
			windowMs: UNA_HORA,
			max: 10,
			skipSuccessfulRequests: true,
			message: "Demasiados registros desde esta dirección, inténtalo más tarde",
		});
		// Consultar una invitación: 30 por IP cada 15 minutos
		const invitacionPorIp = rateLimit({ windowMs: QUINCE_MINUTOS, max: 30 });
		// Refresh: 30 por IP cada 15 minutos
		const refreshPorIp = rateLimit({ windowMs: QUINCE_MINUTOS, max: 30 });
		// Cambio de contraseña: 5 por IP cada 15 minutos
		const cambioPasswordPorIp = rateLimit({ windowMs: QUINCE_MINUTOS, max: 5 });
		// Enlaces por correo: 5 por IP cada 15 minutos (evita usar el sistema para enviar spam)
		const enlacesPorIp = rateLimit({
			windowMs: QUINCE_MINUTOS,
			max: 5,
			message: "Demasiadas solicitudes, inténtalo más tarde",
		});

		/**
		 * @openapi
		 * /api/auth/login:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Iniciar sesión
		 *     requestBody:
		 *       required: true
		 *       content:
		 *         application/json:
		 *           schema:
		 *             type: object
		 *             properties:
		 *               email:
		 *                 type: string
		 *               password:
		 *                 type: string
		 *     responses:
		 *       200:
		 *         description: Login exitoso, devuelve accessToken y guarda refreshToken en una cookie HttpOnly.
		 *       401:
		 *         description: Credenciales inválidas
		 */
		this.router.post(
			"/login",
			loginPorIp,
			loginPorCuenta,
			this.loginController.run,
		);

		// 2FA: 10 intentos por IP cada 15 minutos (además del bloqueo por cuenta tras 5 fallos)
		const dosFactoresPorIp = rateLimit({
			windowMs: QUINCE_MINUTOS,
			max: 10,
			message: "Demasiados intentos de verificación, inténtalo más tarde",
		});

		/**
		 * @openapi
		 * /api/auth/2fa/login/verificar:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Segundo paso del login con código TOTP o de recuperación
		 *     description: >
		 *       Usa el tokenDesafio que devuelve /login con requiere2fa=verificar (caduca en 5 min).
		 *       Los fallos cuentan para el bloqueo de la cuenta (5 fallos = 15 min).
		 *     responses:
		 *       200:
		 *         description: Sesión iniciada (accessToken y cookie del refresh token)
		 *       401:
		 *         description: Código inválido, cuenta bloqueada o desafío caducado
		 */
		this.router.post(
			"/2fa/login/verificar",
			dosFactoresPorIp,
			this.verificarDosFactoresController.run,
		);

		/**
		 * @openapi
		 * /api/auth/2fa/login/configurar:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Genera el secreto TOTP de un ADMIN que debe activar el 2FA para entrar
		 *     description: Usa el tokenDesafio de /login con requiere2fa=configurar.
		 *     responses:
		 *       200:
		 *         description: secreto y otpauthUri para la app autenticadora
		 */
		this.router.post(
			"/2fa/login/configurar",
			dosFactoresPorIp,
			this.configurarDosFactoresController.run,
		);

		/**
		 * @openapi
		 * /api/auth/2fa/login/activar:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Activa el 2FA con un código de la app e inicia sesión
		 *     responses:
		 *       200:
		 *         description: codigosRecuperacion (solo se muestran una vez), accessToken y user
		 */
		this.router.post(
			"/2fa/login/activar",
			dosFactoresPorIp,
			this.activarDosFactoresController.run,
		);

		/**
		 * @openapi
		 * /api/auth/2fa:
		 *   get:
		 *     tags: [Auth]
		 *     summary: Estado del 2FA del usuario autenticado
		 *     security:
		 *       - BearerAuth: []
		 *     responses:
		 *       200:
		 *         description: activado y códigos de recuperación restantes
		 */
		this.router.get(
			"/2fa",
			this.authMiddleware.handle,
			this.estadoDosFactoresController.run,
		);

		/**
		 * @openapi
		 * /api/auth/2fa/configurar:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Genera un secreto TOTP pendiente para el usuario autenticado
		 *     security:
		 *       - BearerAuth: []
		 *     responses:
		 *       200:
		 *         description: secreto y otpauthUri
		 *       409:
		 *         description: El 2FA ya está activado
		 */
		this.router.post(
			"/2fa/configurar",
			this.authMiddleware.handle,
			dosFactoresPorIp,
			this.configurarDosFactoresController.run,
		);

		/**
		 * @openapi
		 * /api/auth/2fa/activar:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Activa el 2FA del usuario autenticado
		 *     security:
		 *       - BearerAuth: []
		 *     responses:
		 *       200:
		 *         description: codigosRecuperacion (solo se muestran una vez)
		 *       400:
		 *         description: Código inválido
		 */
		this.router.post(
			"/2fa/activar",
			this.authMiddleware.handle,
			dosFactoresPorIp,
			this.activarDosFactoresController.run,
		);

		/**
		 * @openapi
		 * /api/auth/sesiones:
		 *   get:
		 *     tags: [Auth]
		 *     summary: Sesiones activas del usuario autenticado
		 *     security:
		 *       - BearerAuth: []
		 *     responses:
		 *       200:
		 *         description: Lista de sesiones; `actual` marca la de este navegador
		 */
		this.router.get(
			"/sesiones",
			this.authMiddleware.handle,
			this.listarSesionesController.run,
		);

		/**
		 * @openapi
		 * /api/auth/sesiones/{id}:
		 *   delete:
		 *     tags: [Auth]
		 *     summary: Cerrar una sesión propia
		 *     security:
		 *       - BearerAuth: []
		 *     responses:
		 *       200:
		 *         description: Sesión cerrada
		 *       404:
		 *         description: No existe, no es tuya o ya estaba cerrada
		 */
		this.router.delete(
			"/sesiones/:id",
			this.authMiddleware.handle,
			this.revocarSesionController.run,
		);

		/**
		 * @openapi
		 * /api/auth/invitacion:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Datos de una invitación a partir de su token
		 *     responses:
		 *       200:
		 *         description: Rancho, correo invitado, rol y si ese correo ya tiene cuenta
		 *       400:
		 *         description: Invitación inválida, usada o caducada
		 */
		this.router.post(
			"/invitacion",
			invitacionPorIp,
			this.consultarInvitacionController.run,
		);

		/**
		 * @openapi
		 * /api/auth/register:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Crear una cuenta con una invitación (no hay registro público)
		 *     requestBody:
		 *       required: true
		 *       content:
		 *         application/json:
		 *           schema:
		 *             type: object
		 *             properties:
		 *               token:
		 *                 type: string
		 *               name:
		 *                 type: string
		 *               password:
		 *                 type: string
		 *     responses:
		 *       201:
		 *         description: Cuenta creada con el correo invitado y unida al rancho
		 *       400:
		 *         description: Invitación inválida, usada o caducada
		 *       409:
		 *         description: El correo ya tiene cuenta; se acepta iniciando sesión
		 */
		this.router.post("/register", registroPorIp, this.registerController.run);

		/**
		 * @openapi
		 * /api/auth/verify-email:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Verificar el correo con el token del enlace enviado al registrarse
		 *     responses:
		 *       200:
		 *         description: Correo verificado
		 *       400:
		 *         description: Enlace inválido o caducado
		 */
		this.router.post(
			"/verify-email",
			enlacesPorIp,
			this.verificarEmailController.run,
		);

		/**
		 * @openapi
		 * /api/auth/forgot-password:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Enviar un enlace para restablecer la contraseña
		 *     description: Responde igual exista o no el correo.
		 *     responses:
		 *       200:
		 *         description: Solicitud recibida
		 */
		this.router.post(
			"/forgot-password",
			enlacesPorIp,
			this.solicitarRecuperacionController.run,
		);

		/**
		 * @openapi
		 * /api/auth/reset-password:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Restablecer la contraseña con el token del enlace (cierra todas las sesiones)
		 *     responses:
		 *       200:
		 *         description: Contraseña actualizada
		 *       400:
		 *         description: Enlace inválido o caducado, o contraseña débil
		 */
		this.router.post(
			"/reset-password",
			enlacesPorIp,
			this.restablecerPasswordController.run,
		);

		/**
		 * @openapi
		 * /api/auth/refresh:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Renovar tokens usando un refresh token válido
		 *     description: >
		 *       Rota el refresh token: el token enviado en la cookie se revoca y se genera
		 *       un nuevo accessToken (devuelto en respuesta JSON) y se guarda el nuevo refreshToken en la cookie (Refresh Token Rotation).
		 *     responses:
		 *       200:
		 *         description: Tokens renovados exitosamente, devuelve accessToken.
		 *       401:
		 *         description: Refresh token inválido o expirado en la cookie
		 */
		this.router.post("/refresh", refreshPorIp, this.refreshTokenController.run);

		/**
		 * @openapi
		 * /api/auth/logout:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Cerrar sesión (revocar refresh token)
		 *     description: >
		 *       Revoca el refresh token almacenado en la cookie y expira dicha cookie.
		 *     responses:
		 *       200:
		 *         description: Sesión cerrada correctamente
		 *       401:
		 *         description: Refresh token inválido o expirado en la cookie
		 */
		this.router.post("/logout", this.logoutController.run);

		/**
		 * @openapi
		 * /api/auth/change-password:
		 *   post:
		 *     tags: [Auth]
		 *     summary: Cambiar la contraseña propia
		 *     description: >
		 *       Verifica la contraseña actual, guarda la nueva y revoca todas las sesiones.
		 *     requestBody:
		 *       required: true
		 *       content:
		 *         application/json:
		 *           schema:
		 *             type: object
		 *             properties:
		 *               currentPassword:
		 *                 type: string
		 *               newPassword:
		 *                 type: string
		 *     responses:
		 *       200:
		 *         description: Contraseña actualizada
		 *       400:
		 *         description: Contraseña actual incorrecta o nueva inválida
		 */
		this.router.post(
			"/change-password",
			this.authMiddleware.handle,
			cambioPasswordPorIp,
			this.changePasswordController.run,
		);

		/**
		 * @openapi
		 * /api/auth/me:
		 *   patch:
		 *     tags: [Auth]
		 *     summary: Editar el perfil del usuario autenticado (nombre y email)
		 *     security:
		 *       - BearerAuth: []
		 *     requestBody:
		 *       required: true
		 *       content:
		 *         application/json:
		 *           schema:
		 *             type: object
		 *             properties:
		 *               name:
		 *                 type: string
		 *               email:
		 *                 type: string
		 *     responses:
		 *       200:
		 *         description: Perfil actualizado
		 *       400:
		 *         description: Validación fallida o email en uso
		 */
		this.router.patch(
			"/me",
			this.authMiddleware.handle,
			this.updateProfileController.run,
		);
	}
}
