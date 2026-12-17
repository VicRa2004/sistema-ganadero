import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import type { EstadoDosFactoresUseCase } from "../../../application/useCases/EstadoDosFactoresUseCase";

@injectable()
export class EstadoDosFactoresController extends BaseController {
	constructor(
		@inject("EstadoDosFactoresUseCase")
		private readonly useCase: EstadoDosFactoresUseCase,
	) {
		super();
	}

	run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () =>
			this.ok(c, await this.useCase.run(this.getUsuarioId(c))),
		);
	};
}
