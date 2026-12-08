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

	enviarVerificacion(user: User): Promise<void> {
		return this.enviarConToken(
			user,
			"VERIFICACION",
			"Verifica tu correo",
			(url) =>
				`Hola ${user.getName()}:\n\nConfirma tu correo para activar tu cuenta en Sistema Ganadero:\n${url}\n\nEl enlace vale 24 horas. Si no creaste la cuenta, ignora este mensaje.`,
			"/verificar-correo",
		);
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

	/** Al registrarse con un correo que ya tiene cuenta verificada: se avisa al dueño, no al que registra. */
	enviarAvisoCuentaExistente(user: User): Promise<void> {
		return this.enviarSeguro({
			para: user.getEmail(),
			asunto: "Ya tienes una cuenta",
			texto: `Hola ${user.getName()}:\n\nAlguien intentó registrarse con este correo, pero ya tienes una cuenta en Sistema Ganadero.\nSi olvidaste tu contraseña, recupérala en:\n${env.APP_URL}/recuperar-contrasena\n\nSi no fuiste tú, ignora este mensaje.`,
		});
	}

	private async enviarConToken(
		user: User,
		tipo: TipoTokenEmail,
		asunto: string,
		texto: (url: string) => string,
		ruta: string,
	): Promise<void> {
		const token = this.tokenService.generateRefreshToken();
		const expiraEn = new Date(Date.now() + HORAS_VALIDEZ[tipo] * 3_600_000);
		await this.tokens.crear(user.getId(), tipo, this.hash(token), expiraEn);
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
