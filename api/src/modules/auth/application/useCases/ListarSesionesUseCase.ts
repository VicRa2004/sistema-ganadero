import { inject, injectable } from "tsyringe";
import type { RefreshTokenRepository } from "../../domain/repository/RefreshTokenRepository";
import type { TokenService } from "../../domain/service/TokenService";

export interface SesionDto {
	id: number;
	iniciadaEn: string;
	ultimoUso: string;
	expiraEn: string;
	userAgent: string | null;
	ip: string | null;
	/** La sesión del navegador que hace la petición. */
	actual: boolean;
}

@injectable()
export class ListarSesionesUseCase {
	constructor(
		@inject("RefreshTokenRepository")
		private readonly refreshTokens: RefreshTokenRepository,
		@inject("JwtService") private readonly tokenService: TokenService,
	) {}

	async run(userId: number, refreshTokenActual?: string): Promise<SesionDto[]> {
		const hashActual = refreshTokenActual
			? this.tokenService.hashRefreshToken(refreshTokenActual)
			: null;
		const sesiones = await this.refreshTokens.listarActivas(userId);
		return sesiones.map((s) => ({
			id: s.id,
			iniciadaEn: s.iniciadaEn.toISOString(),
			ultimoUso: s.ultimoUso.toISOString(),
			expiraEn: s.expiresAt.toISOString(),
			userAgent: s.userAgent,
			ip: s.ip,
			actual: s.tokenHash === hashActual,
		}));
	}
}
