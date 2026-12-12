import { injectable, inject } from "tsyringe";
import type { LoginDto } from "../dtos/LoginDto";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { UserRepository } from "@/core/user/domain/repository/UserRepository";
import type { PasswordHasher } from "@/core/user/domain/service/PasswordHasher";
import type { IssueSessionService } from "../services/IssueSessionService";
import type { UserDto } from "@/core/user/application/dtos/UserDto";
import { UserMapper } from "@/core/user/application/mappers/UserMapper";
import type { LoginAttemptRepository } from "../../domain/repository/LoginAttemptRepository";
import type { TokenEmailRepository } from "../../domain/repository/TokenEmailRepository";
import type { DosFactoresRepository } from "../../domain/repository/DosFactoresRepository";
import type { ContextoSesion } from "../../domain/repository/RefreshTokenRepository";
import type {
	DesafioDosFactoresService,
	PropositoDesafio,
} from "../services/DesafioDosFactoresService";

export const MAX_INTENTOS_LOGIN = 5;
export const MINUTOS_BLOQUEO_LOGIN = 15;

export type ResultadoLogin =
	| { accessToken: string; refreshToken: string; user: UserDto }
	/** Contraseña correcta pero falta el segundo factor: no se emite sesión todavía. */
	| { requiere2fa: PropositoDesafio; tokenDesafio: string };

/**
 * Hash bcrypt de un valor aleatorio descartado. Se compara contra él cuando el usuario no
 * existe para que el tiempo de respuesta no delate qué correos están registrados.
 * Debe usar el mismo costo (10) que BcryptPasswordHasherService.
 */
const HASH_FICTICIO =
	"$2b$10$yRjEBn7/qYHqcemXatF7q.TtkTAh57qxqL7.h09R8a/wkkQxI6cw6";

@injectable()
export class LoginUseCase {
	constructor(
		@inject("UserRepository") private readonly userRepository: UserRepository,
		@inject("PasswordHasher") private readonly passwordHasher: PasswordHasher,
		@inject("IssueSessionService")
		private readonly issueSession: IssueSessionService,
		@inject("LoginAttemptRepository")
		private readonly loginAttempts: LoginAttemptRepository,
		@inject("TokenEmailRepository")
		private readonly tokens: TokenEmailRepository,
		@inject("DosFactoresRepository")
		private readonly dosFactores: DosFactoresRepository,
		@inject("DesafioDosFactoresService")
		private readonly desafio: DesafioDosFactoresService,
	) {}

	async run(dto: LoginDto, contexto?: ContextoSesion): Promise<ResultadoLogin> {
		const user = await this.userRepository.findByEmail(dto.email);

		// Siempre se ejecuta bcrypt, exista o no el usuario, para igualar los tiempos
		const isPasswordValid = await this.passwordHasher.compare(
			dto.password,
			user ? user.getPasswordHash() : HASH_FICTICIO,
		);

		const bloqueada = user
			? (await this.loginAttempts.obtenerBloqueo(user.getId())) !== null
			: false;

		// Misma respuesta que con credenciales erróneas para no revelar si el correo existe ni el estado de la cuenta
		if (!user || !isPasswordValid || !user.getIsActive() || bloqueada) {
			// Durante el bloqueo no se cuentan más fallos: no se alarga indefinidamente
			if (user && !isPasswordValid && !bloqueada) {
				await this.loginAttempts.registrarFallo(
					user.getId(),
					MAX_INTENTOS_LOGIN,
					MINUTOS_BLOQUEO_LOGIN,
				);
			}
			throw new BaseError("Credenciales inválidas", 401);
		}

		// Solo se dice tras validar la contraseña: no revela qué correos existen
		if (!(await this.tokens.estaVerificado(user.getId()))) {
			throw new BaseError(
				"Verifica tu correo antes de iniciar sesión. Revisa tu bandeja de entrada.",
				403,
			);
		}

		// También solo tras validar la contraseña: no revela quién tiene 2FA.
		// El contador de fallos no se reinicia hasta superar el segundo factor.
		const proposito = await this.segundoFactorPendiente(
			user.getId(),
			user.getRole(),
		);
		if (proposito) {
			return {
				requiere2fa: proposito,
				tokenDesafio: this.desafio.emitir(user.getId(), proposito),
			};
		}

		await this.loginAttempts.reiniciar(user.getId());
		const session = await this.issueSession.emitir(user, contexto);

		return {
			...session,
			user: UserMapper.toDto(user),
		};
	}

	private async segundoFactorPendiente(
		userId: number,
		role: string,
	): Promise<PropositoDesafio | null> {
		if ((await this.dosFactores.obtener(userId))?.activado) return "verificar";
		// El 2FA es obligatorio para ADMIN: sin él debe configurarlo antes de entrar
		return role === "ADMIN" ? "configurar" : null;
	}
}
