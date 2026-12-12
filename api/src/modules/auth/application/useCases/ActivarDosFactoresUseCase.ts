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
import type { IdentidadDosFactores } from "./ConfigurarDosFactoresUseCase";

export interface ResultadoActivacion {
	/** En claro: solo se muestran esta vez. */
	codigosRecuperacion: string[];
	/** Solo si se activó durante el login (tokenDesafio): completa el inicio de sesión. */
	sesion?: { accessToken: string; refreshToken: string; user: UserDto };
}

/** Confirma el secreto pendiente con un código de la app y crea los códigos de recuperación. */
@injectable()
export class ActivarDosFactoresUseCase {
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
		identidad: IdentidadDosFactores & { codigo: string },
		contexto?: ContextoSesion,
	): Promise<ResultadoActivacion> {
		const enLogin = identidad.userId === undefined;
		const userId =
			identidad.userId ??
			this.desafio.leer(identidad.tokenDesafio ?? "", "configurar");
		const user = await this.userRepository.findById(userId);
		if (!user?.getIsActive()) throw new BaseError("Usuario no encontrado", 404);

		const estado = await this.dosFactores.obtener(userId);
		if (estado?.activado) throw new BaseError("El 2FA ya está activado", 409);
		if (!estado?.secretoCifrado) {
			throw new BaseError("Primero genera el código QR", 409);
		}

		const paso = this.segundoFactor.verificarCodigo(
			this.segundoFactor.descifrar(estado.secretoCifrado),
			identidad.codigo,
			null,
		);
		if (paso === null)
			throw new BaseError("Código de verificación inválido", 400);

		const codigos = this.segundoFactor.generarCodigosRecuperacion();
		const activado = await this.dosFactores.activar(
			userId,
			paso,
			codigos.map((c) => this.segundoFactor.hashCodigoRecuperacion(c)),
		);
		if (!activado) throw new BaseError("El 2FA ya está activado", 409);

		if (!enLogin) return { codigosRecuperacion: codigos };

		await this.loginAttempts.reiniciar(userId);
		const session = await this.issueSession.emitir(user, contexto);
		return {
			codigosRecuperacion: codigos,
			sesion: { ...session, user: UserMapper.toDto(user) },
		};
	}
}
