import { inject, injectable } from "tsyringe";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { TokenEmailRepository } from "../../domain/repository/TokenEmailRepository";
import type { EnlacesCorreoService } from "../services/EnlacesCorreoService";

@injectable()
export class VerificarEmailUseCase {
	constructor(
		@inject("TokenEmailRepository")
		private readonly tokens: TokenEmailRepository,
		@inject("EnlacesCorreoService")
		private readonly enlaces: EnlacesCorreoService,
	) {}

	async run(token: string): Promise<void> {
		const userId = await this.tokens.consumir(
			this.enlaces.hash(token),
			"VERIFICACION",
		);
		if (!userId) throw new BaseError("El enlace no es válido o caducó", 400);
		await this.tokens.marcarVerificado(userId, true);
	}
}
