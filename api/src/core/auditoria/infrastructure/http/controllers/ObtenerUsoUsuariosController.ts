import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type { ObtenerUsoUsuariosUseCase } from "../../../application/useCases/ObtenerUsoUsuariosUseCase";
import { usoUsuariosQuerySchema } from "../schemas/AuditoriaSchemas";

@injectable()
export class ObtenerUsoUsuariosController extends BaseController {
	constructor(
		@inject("ObtenerUsoUsuariosUseCase")
		private readonly useCase: ObtenerUsoUsuariosUseCase,
	) {
		super();
	}

	public run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const { dias } = validate(usoUsuariosQuerySchema, c.req.query());
			return this.ok(c, await this.useCase.run(dias, this.getRanchoOTodos(c)));
		});
	};
}
