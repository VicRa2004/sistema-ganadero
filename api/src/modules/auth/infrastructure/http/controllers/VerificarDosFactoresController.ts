import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type { VerificarDosFactoresUseCase } from "../../../application/useCases/VerificarDosFactoresUseCase";
import { contextoSesion, guardarRefreshCookie } from "../refreshTokenCookie";
import { verificarDosFactoresSchema } from "../schemas/authSchemas";

@injectable()
export class VerificarDosFactoresController extends BaseController {
	constructor(
		@inject("VerificarDosFactoresUseCase")
		private readonly useCase: VerificarDosFactoresUseCase,
	) {
		super();
	}

	run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const dto = validate(verificarDosFactoresSchema, await c.req.json());
			const { accessToken, refreshToken, user } = await this.useCase.run(
				dto,
				contextoSesion(c),
			);
			guardarRefreshCookie(c, refreshToken);
			return this.ok(c, { accessToken, user });
		});
	};
}
