import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type { ConfigurarDosFactoresUseCase } from "../../../application/useCases/ConfigurarDosFactoresUseCase";
import { configurarDosFactoresSchema } from "../schemas/authSchemas";

/** Sirve a /2fa/configurar (con sesión) y a /2fa/login/configurar (con tokenDesafio). */
@injectable()
export class ConfigurarDosFactoresController extends BaseController {
	constructor(
		@inject("ConfigurarDosFactoresUseCase")
		private readonly useCase: ConfigurarDosFactoresUseCase,
	) {
		super();
	}

	run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const body = await c.req.json().catch(() => ({}));
			const { tokenDesafio } = validate(configurarDosFactoresSchema, body);
			const userId = c.get("user")?.id;
			return this.ok(c, await this.useCase.run({ userId, tokenDesafio }));
		});
	};
}
