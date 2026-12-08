import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type { RestablecerPasswordUseCase } from "../../../application/useCases/RestablecerPasswordUseCase";
import { restablecerPasswordSchema } from "../schemas/authSchemas";

@injectable()
export class RestablecerPasswordController extends BaseController {
	constructor(
		@inject("RestablecerPasswordUseCase")
		private readonly useCase: RestablecerPasswordUseCase,
	) {
		super();
	}

	run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const { token, password } = validate(
				restablecerPasswordSchema,
				await c.req.json(),
			);
			await this.useCase.run(token, password);
			return this.ok(c, {
				message: "Contraseña actualizada. Inicia sesión con la nueva.",
			});
		});
	};
}
