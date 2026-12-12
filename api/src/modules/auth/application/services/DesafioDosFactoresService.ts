import { inject, injectable } from "tsyringe";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { TokenService } from "../../domain/service/TokenService";

/** verificar: el usuario ya tiene 2FA. configurar: ADMIN que debe activarlo para entrar. */
export type PropositoDesafio = "verificar" | "configurar";

const DURACION_DESAFIO = "5m";

/**
 * Token de corta duración que se entrega tras validar la contraseña cuando falta el segundo factor.
 * No lleva `id`, así que authMiddleware lo rechaza como access token.
 */
@injectable()
export class DesafioDosFactoresService {
	constructor(
		@inject("JwtService") private readonly tokenService: TokenService,
	) {}

	emitir(userId: number, proposito: PropositoDesafio): string {
		return this.tokenService.generateToken(
			{ desafio2fa: userId, proposito },
			DURACION_DESAFIO,
		);
	}

	/** Devuelve el userId del desafío o lanza 401 si caducó, es inválido o de otro propósito. */
	leer(token: string, proposito: PropositoDesafio): number {
		let payload: unknown;
		try {
			payload = this.tokenService.verifyToken(token);
		} catch {
			payload = null;
		}
		const p = payload as { desafio2fa?: unknown; proposito?: unknown } | null;
		if (typeof p?.desafio2fa !== "number" || p.proposito !== proposito) {
			throw new BaseError(
				"El inicio de sesión caducó; vuelve a introducir tu contraseña",
				401,
			);
		}
		return p.desafio2fa;
	}
}
