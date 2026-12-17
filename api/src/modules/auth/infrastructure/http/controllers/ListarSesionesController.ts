import type { Context } from "hono";
import { getCookie } from "hono/cookie";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import type { ListarSesionesUseCase } from "../../../application/useCases/ListarSesionesUseCase";
import { REFRESH_COOKIE_NAME } from "../refreshTokenCookie";

@injectable()
export class ListarSesionesController extends BaseController {
	constructor(
		@inject("ListarSesionesUseCase")
		private readonly useCase: ListarSesionesUseCase,
	) {
		super();
	}

	run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () =>
			this.ok(
				c,
				// La cookie (path /api/auth) permite marcar la sesión de este navegador
				await this.useCase.run(
					this.getUsuarioId(c),
					getCookie(c, REFRESH_COOKIE_NAME),
				),
			),
		);
	};
}
