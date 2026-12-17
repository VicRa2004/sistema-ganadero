import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import type { RevocarSesionUseCase } from "../../../application/useCases/RevocarSesionUseCase";

@injectable()
export class RevocarSesionController extends BaseController {
	constructor(
		@inject("RevocarSesionUseCase")
		private readonly useCase: RevocarSesionUseCase,
	) {
		super();
	}

	run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const id = Number(c.req.param("id"));
			if (!Number.isSafeInteger(id) || id <= 0) {
				throw new BaseError("Sesión no encontrada", 404);
			}
			await this.useCase.run(this.getUsuarioId(c), id);
			return this.ok(c, { message: "Sesión cerrada" });
		});
	};
}
