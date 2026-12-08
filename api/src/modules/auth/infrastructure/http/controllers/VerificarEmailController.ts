import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type { VerificarEmailUseCase } from "../../../application/useCases/VerificarEmailUseCase";
import { verificarEmailSchema } from "../schemas/authSchemas";

@injectable()
export class VerificarEmailController extends BaseController {
	constructor(
		@inject("VerificarEmailUseCase")
		private readonly useCase: VerificarEmailUseCase,
	) {
		super();
	}

	run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const { token } = validate(verificarEmailSchema, await c.req.json());
			await this.useCase.run(token);
			return this.ok(c, {
				message: "Correo verificado. Ya puedes iniciar sesión.",
			});
		});
	};
}
