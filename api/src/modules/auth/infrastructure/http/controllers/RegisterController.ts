import type { Context } from "hono";
import { injectable, inject } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import type { RegisterUseCase } from "../../../application/useCases/RegisterUseCase";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import { registerSchema } from "../schemas/authSchemas";

@injectable()
export class RegisterController extends BaseController {
	constructor(
		@inject("RegisterUseCase")
		private readonly registerUseCase: RegisterUseCase,
	) {
		super();
	}

	run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const dto = validate(registerSchema, await c.req.json());
			await this.registerUseCase.run(dto);
			// Igual exista o no el correo: no se revela quién tiene cuenta
			return c.json(
				{
					message:
						"Te enviamos un correo para verificar tu cuenta. Revisa tu bandeja de entrada.",
				},
				202,
			);
		});
	};
}
