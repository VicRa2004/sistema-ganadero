import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type { EliminarFotoGanadoUseCase } from "../../../application/useCases/FotoGanadoUseCases";
import { ganadoIdSchema } from "../schemas/GanadoSchemas";

@injectable()
export class EliminarFotoGanadoController extends BaseController {
	constructor(
		@inject("EliminarFotoGanadoUseCase")
		private readonly useCase: EliminarFotoGanadoUseCase,
	) {
		super();
	}

	public run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const { id } = validate(ganadoIdSchema, { id: c.req.param("id") });
			const { id: fotoId } = validate(ganadoIdSchema, {
				id: c.req.param("fotoId"),
			});
			await this.useCase.run(id, fotoId, this.getActor(c));
			return c.body(null, 204);
		});
	};
}
