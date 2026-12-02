import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type { EliminarAdjuntoTratamientoUseCase } from "../../../application/useCases/AdjuntoTratamientoUseCases";
import { tratamientoIdSchema } from "../schemas/tratamientoMedicoSchema";

@injectable()
export class EliminarAdjuntoTratamientoController extends BaseController {
	constructor(
		@inject("EliminarAdjuntoTratamientoUseCase")
		private readonly useCase: EliminarAdjuntoTratamientoUseCase,
	) {
		super();
	}

	public run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const { id } = validate(tratamientoIdSchema, { id: c.req.param("id") });
			const { id: adjuntoId } = validate(tratamientoIdSchema, {
				id: c.req.param("adjuntoId"),
			});
			await this.useCase.run(id, adjuntoId, this.getActor(c));
			return c.body(null, 204);
		});
	};
}
