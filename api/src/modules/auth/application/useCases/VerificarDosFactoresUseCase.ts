import { inject, injectable } from "tsyringe";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { UserDto } from "@/core/user/application/dtos/UserDto";
import { UserMapper } from "@/core/user/application/mappers/UserMapper";
import type { UserRepository } from "@/core/user/domain/repository/UserRepository";
import type { DosFactoresRepository } from "../../domain/repository/DosFactoresRepository";
import type { LoginAttemptRepository } from "../../domain/repository/LoginAttemptRepository";
import type { ContextoSesion } from "../../domain/repository/RefreshTokenRepository";
import type { SegundoFactorService } from "../../domain/service/SegundoFactorService";
import type { DesafioDosFactoresService } from "../services/DesafioDosFactoresService";
import type { IssueSessionService } from "../services/IssueSessionService";
import { MAX_INTENTOS_LOGIN, MINUTOS_BLOQUEO_LOGIN } from "./LoginUseCase";

const CODIGO_INVALIDO = "Código de verificación inválido";

/** Segundo paso del login: código TOTP o de recuperación. Comparte el bloqueo por intentos del login. */
@injectable()
export class VerificarDosFactoresUseCase {
	constructor(
		@inject("UserRepository") private readonly userRepository: UserRepository,
		@inject("DosFactoresRepository")
		private readonly dosFactores: DosFactoresRepository,
		@inject("SegundoFactorService")
		private readonly segundoFactor: SegundoFactorService,
		@inject("DesafioDosFactoresService")
		private readonly desafio: DesafioDosFactoresService,
		@inject("LoginAttemptRepository")
		private readonly loginAttempts: LoginAttemptRepository,
		@inject("IssueSessionService")
		private readonly issueSession: IssueSessionService,
	) {}

	async run(
		dto: { tokenDesafio: string; codigo: string },
		contexto?: ContextoSesion,
	): Promise<{ accessToken: string; refreshToken: string; user: UserDto }> {
		const userId = this.desafio.leer(dto.tokenDesafio, "verificar");
		const user = await this.userRepository.findById(userId);
		const estado = await this.dosFactores.obtener(userId);

		if (
			!user?.getIsActive() ||
			!estado?.activado ||
			!estado.secretoCifrado ||
			(await this.loginAttempts.obtenerBloqueo(userId)) !== null
		) {
			throw new BaseError(CODIGO_INVALIDO, 401);
		}

		const valido = /^\d{6}$/.test(dto.codigo)
			? await this.comprobarTotp(
					userId,
					estado.secretoCifrado,
					dto.codigo,
					estado.ultimoPaso,
				)
			: await this.dosFactores.consumirCodigoRecuperacion(
					userId,
					this.segundoFactor.hashCodigoRecuperacion(dto.codigo),
				);

		if (!valido) {
			await this.loginAttempts.registrarFallo(
				userId,
				MAX_INTENTOS_LOGIN,
				MINUTOS_BLOQUEO_LOGIN,
			);
			throw new BaseError(CODIGO_INVALIDO, 401);
		}

		await this.loginAttempts.reiniciar(userId);
		const session = await this.issueSession.emitir(user, contexto);
		return { ...session, user: UserMapper.toDto(user) };
	}

	private async comprobarTotp(
		userId: number,
		secretoCifrado: string,
		codigo: string,
		ultimoPaso: number | null,
	): Promise<boolean> {
		const paso = this.segundoFactor.verificarCodigo(
			this.segundoFactor.descifrar(secretoCifrado),
			codigo,
			ultimoPaso,
		);
		// registrarPaso es atómico: dos peticiones con el mismo código no pasan ambas
		return (
			paso !== null && (await this.dosFactores.registrarPaso(userId, paso))
		);
	}
}
