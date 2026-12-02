import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type { ListarAdjuntosTratamientoUseCase } from "../../../application/useCases/AdjuntoTratamientoUseCases";
import { tratamientoIdSchema } from "../schemas/tratamientoMedicoSchema";

@injectable()
export class ListarAdjuntosTratamientoController extends BaseController {
	constructor(
		@inject("ListarAdjuntosTratamientoUseCase")
		private readonly useCase: ListarAdjuntosTratamientoUseCase,
	) {
		super();
	}

	public run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const { id } = validate(tratamientoIdSchema, { id: c.req.param("id") });
			const result = await this.useCase.run(id, this.getActor(c));
			return this.ok(c, result);
		});
	};
}
