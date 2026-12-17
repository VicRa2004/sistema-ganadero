import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type { ObtenerCapacidadTerrenoUseCase } from "../../../application/useCases/ObtenerCapacidadTerrenoUseCase";
import { terrenoIdSchema } from "../schemas/TerrenoSchemas";

@injectable()
export class ObtenerCapacidadTerrenoController extends BaseController {
	constructor(
		@inject("ObtenerCapacidadTerrenoUseCase")
		private readonly obtenerCapacidadTerrenoUseCase: ObtenerCapacidadTerrenoUseCase,
	) {
		super();
	}

	public run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const idParam = c.req.param("id");
			const { id } = validate(terrenoIdSchema, { id: idParam });

			const result = await this.obtenerCapacidadTerrenoUseCase.run(
				id,
				this.getActor(c),
			);
			return this.ok(c, result);
		});
	};
}
