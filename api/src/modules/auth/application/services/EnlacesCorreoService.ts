import { inject, injectable } from "tsyringe";
import { env } from "@/core/config/env";
import { logger } from "@/core/config/logger";
import type { EmailService } from "@/core/shared/domain/services/EmailService";
import type { User } from "@/core/user/domain/User";
import type {
	TipoTokenEmail,
	TokenEmailRepository,
} from "../../domain/repository/TokenEmailRepository";
import type { TokenService } from "../../domain/service/TokenService";

const HORAS_VALIDEZ: Record<TipoTokenEmail, number> = {
	VERIFICACION: 24,
	RECUPERACION: 1,
};

/** Crea enlaces de un solo uso y los envía por correo. */
@injectable()
export class EnlacesCorreoService {
	constructor(
		@inject("JwtService") private readonly tokenService: TokenService,
		@inject("TokenEmailRepository")
		private readonly tokens: TokenEmailRepository,
		@inject("EmailService") private readonly email: EmailService,
	) {}

	/** Hash con el que se guarda y se busca un token recibido. */
	hash(token: string): string {
		return this.tokenService.hashRefreshToken(token);
	}

	/** Token aleatorio para un enlace y el hash con el que se guarda. */
	nuevoToken(): { token: string; hash: string } {
		const token = this.tokenService.generateRefreshToken();
		return { token, hash: this.hash(token) };
	}

	enviarRecuperacion(user: User): Promise<void> {
		return this.enviarConToken(
			user,
			"RECUPERACION",
			"Restablece tu contraseña",
			(url) =>
				`Hola ${user.getName()}:\n\nPara elegir una contraseña nueva entra en:\n${url}\n\nEl enlace vale 1 hora. Si no lo pediste, ignora este mensaje: tu contraseña no cambia.`,
			"/restablecer-contrasena",
		);
	}

	/** Al dueño de un rancho nuevo que aún no tenía cuenta, para que elija su contraseña. */
	enviarAltaRancho(user: User, rancho: string): Promise<void> {
		return this.enviarConToken(
			user,
			"RECUPERACION",
			`Tu rancho ${rancho} ya está en Sistema Ganadero`,
			(url) =>
				`Hola ${user.getName()}:\n\nSe creó el rancho "${rancho}" y eres su dueño. Para entrar, elige tu contraseña en:\n${url}\n\nEl enlace vale 1 hora. Si caduca, pide otro con este mismo correo en:\n${env.APP_URL}/recuperar-contrasena`,
			"/restablecer-contrasena",
		);
	}

	/** Lanza si el correo no se pudo enviar: quien invita debe saberlo. */
	enviarInvitacion(
		invitacion: {
			email: string;
			organizacionNombre: string;
			creadaPor: string;
		},
		token: string,
	): Promise<void> {
		return this.email.enviar({
			para: invitacion.email,
			asunto: `Invitación al rancho ${invitacion.organizacionNombre}`,
			texto: `Hola:\n\n${invitacion.creadaPor} te invitó al rancho "${invitacion.organizacionNombre}" en Sistema Ganadero. Para unirte entra en:\n${env.APP_URL}/invitacion?token=${token}\n\nEl enlace vale 7 días y solo sirve una vez. Si no esperabas esta invitación, ignora este mensaje.`,
		});
	}

	private async enviarConToken(
		user: User,
		tipo: TipoTokenEmail,
		asunto: string,
		texto: (url: string) => string,
		ruta: string,
	): Promise<void> {
		const { token, hash } = this.nuevoToken();
		const expiraEn = new Date(Date.now() + HORAS_VALIDEZ[tipo] * 3_600_000);
		await this.tokens.crear(user.getId(), tipo, hash, expiraEn);
		const url = `${env.APP_URL}${ruta}?token=${token}`;
		await this.enviarSeguro({
			para: user.getEmail(),
			asunto,
			texto: texto(url),
		});
	}

	// Un fallo de SMTP no debe cambiar la respuesta (delataría si el correo existe)
	private async enviarSeguro(correo: Parameters<EmailService["enviar"]>[0]) {
		try {
			await this.email.enviar(correo);
		} catch (error) {
			logger.error("No se pudo enviar el correo", {
				asunto: correo.asunto,
				error,
			});
		}
	}
}
