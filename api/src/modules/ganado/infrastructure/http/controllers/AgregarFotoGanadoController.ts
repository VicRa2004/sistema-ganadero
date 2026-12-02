import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type { AgregarFotoGanadoUseCase } from "../../../application/useCases/FotoGanadoUseCases";
import { ganadoIdSchema } from "../schemas/GanadoSchemas";

@injectable()
export class AgregarFotoGanadoController extends BaseController {
	constructor(
		@inject("AgregarFotoGanadoUseCase")
		private readonly useCase: AgregarFotoGanadoUseCase,
	) {
		super();
	}

	public run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const { id } = validate(ganadoIdSchema, { id: c.req.param("id") });
			const body = await c.req.parseBody();
			if (!(body.foto instanceof File)) {
				throw new BaseError(
					"Debes adjuntar un archivo en el campo 'foto'",
					400,
				);
			}
			const result = await this.useCase.run(id, body.foto, this.getActor(c));
			return this.created(c, result);
		});
	};
}
