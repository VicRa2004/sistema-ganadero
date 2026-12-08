import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import type { ListarRotacionTerrenosUseCase } from "../../../application/useCases/ListarRotacionTerrenosUseCase";

@injectable()
export class ListarRotacionTerrenosController extends BaseController {
	constructor(
		@inject("ListarRotacionTerrenosUseCase")
		private readonly useCase: ListarRotacionTerrenosUseCase,
	) {
		super();
	}

	public run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			return this.ok(c, await this.useCase.run(this.getActor(c)));
		});
	};
}
