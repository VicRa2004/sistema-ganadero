import { inject, injectable } from "tsyringe";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { UserRepository } from "@/core/user/domain/repository/UserRepository";
import type { DosFactoresRepository } from "../../domain/repository/DosFactoresRepository";
import type { SegundoFactorService } from "../../domain/service/SegundoFactorService";
import type { DesafioDosFactoresService } from "../services/DesafioDosFactoresService";

/** Quién configura: un usuario con sesión (userId) o un ADMIN en pleno login (tokenDesafio). */
export interface IdentidadDosFactores {
	userId?: number;
	tokenDesafio?: string;
}

/** Genera un secreto TOTP pendiente de activar. Nunca reemplaza un 2FA ya activo. */
@injectable()
export class ConfigurarDosFactoresUseCase {
	constructor(
		@inject("UserRepository") private readonly userRepository: UserRepository,
		@inject("DosFactoresRepository")
		private readonly dosFactores: DosFactoresRepository,
		@inject("SegundoFactorService")
		private readonly segundoFactor: SegundoFactorService,
		@inject("DesafioDosFactoresService")
		private readonly desafio: DesafioDosFactoresService,
	) {}

	async run(
		identidad: IdentidadDosFactores,
	): Promise<{ secreto: string; otpauthUri: string }> {
		const userId =
			identidad.userId ??
			this.desafio.leer(identidad.tokenDesafio ?? "", "configurar");
		const user = await this.userRepository.findById(userId);
		if (!user?.getIsActive()) throw new BaseError("Usuario no encontrado", 404);

		const secreto = this.segundoFactor.generarSecreto();
		const guardado = await this.dosFactores.guardarSecretoPendiente(
			userId,
			this.segundoFactor.cifrar(secreto),
		);
		if (!guardado) throw new BaseError("El 2FA ya está activado", 409);

		return {
			secreto,
			otpauthUri: this.segundoFactor.uriOtpauth(secreto, user.getEmail()),
		};
	}
}
