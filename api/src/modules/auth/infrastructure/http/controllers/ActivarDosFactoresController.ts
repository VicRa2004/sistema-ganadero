import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type { ActivarDosFactoresUseCase } from "../../../application/useCases/ActivarDosFactoresUseCase";
import { contextoSesion, guardarRefreshCookie } from "../refreshTokenCookie";
import { activarDosFactoresSchema } from "../schemas/authSchemas";

/** Sirve a /2fa/activar (con sesión) y a /2fa/login/activar (con tokenDesafio, inicia sesión). */
@injectable()
export class ActivarDosFactoresController extends BaseController {
	constructor(
		@inject("ActivarDosFactoresUseCase")
		private readonly useCase: ActivarDosFactoresUseCase,
	) {
		super();
	}

	run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const dto = validate(activarDosFactoresSchema, await c.req.json());
			const { codigosRecuperacion, sesion } = await this.useCase.run(
				{ ...dto, userId: c.get("user")?.id },
				contextoSesion(c),
			);
			if (!sesion) return this.ok(c, { codigosRecuperacion });

			guardarRefreshCookie(c, sesion.refreshToken);
			return this.ok(c, {
				codigosRecuperacion,
				accessToken: sesion.accessToken,
				user: sesion.user,
			});
		});
	};
}
