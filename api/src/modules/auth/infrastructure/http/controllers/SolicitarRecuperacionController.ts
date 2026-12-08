import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type { SolicitarRecuperacionUseCase } from "../../../application/useCases/SolicitarRecuperacionUseCase";
import { solicitarRecuperacionSchema } from "../schemas/authSchemas";

@injectable()
export class SolicitarRecuperacionController extends BaseController {
	constructor(
		@inject("SolicitarRecuperacionUseCase")
		private readonly useCase: SolicitarRecuperacionUseCase,
	) {
		super();
	}

	run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const { email } = validate(
				solicitarRecuperacionSchema,
				await c.req.json(),
			);
			await this.useCase.run(email);
			return this.ok(c, {
				message:
					"Si el correo tiene una cuenta, te enviamos un enlace para restablecer la contraseña.",
			});
		});
	};
}
