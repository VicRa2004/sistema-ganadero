import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type { AgregarAdjuntoTratamientoUseCase } from "../../../application/useCases/AdjuntoTratamientoUseCases";
import { tratamientoIdSchema } from "../schemas/tratamientoMedicoSchema";

@injectable()
export class AgregarAdjuntoTratamientoController extends BaseController {
	constructor(
		@inject("AgregarAdjuntoTratamientoUseCase")
		private readonly useCase: AgregarAdjuntoTratamientoUseCase,
	) {
		super();
	}

	public run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const { id } = validate(tratamientoIdSchema, { id: c.req.param("id") });
			const body = await c.req.parseBody();
			if (!(body.archivo instanceof File)) {
				throw new BaseError(
					"Debes adjuntar un archivo en el campo 'archivo'",
					400,
				);
			}
			const result = await this.useCase.run(id, body.archivo, this.getActor(c));
			return this.created(c, result);
		});
	};
}
