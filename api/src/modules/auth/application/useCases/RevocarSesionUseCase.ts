import { inject, injectable } from "tsyringe";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { RefreshTokenRepository } from "../../domain/repository/RefreshTokenRepository";

/** Cierra una sesión propia. El access token ya emitido sigue valiendo hasta que caduque (15 min). */
@injectable()
export class RevocarSesionUseCase {
	constructor(
		@inject("RefreshTokenRepository")
		private readonly refreshTokens: RefreshTokenRepository,
	) {}

	async run(userId: number, sesionId: number): Promise<void> {
		if (!(await this.refreshTokens.revocarDeUsuario(sesionId, userId))) {
			throw new BaseError("Sesión no encontrada", 404);
		}
	}
}
