import type { Context } from "hono";
import { injectable, inject } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import type { LoginUseCase } from "../../../application/useCases/LoginUseCase";

import { validate } from "@/core/shared/infrastructure/libs/validate";
import { loginSchema } from "../schemas/authSchemas";
import { contextoSesion, guardarRefreshCookie } from "../refreshTokenCookie";

@injectable()
export class LoginController extends BaseController {
	constructor(
		@inject("LoginUseCase") private readonly loginUseCase: LoginUseCase,
	) {
		super();
	}

	run = async (c: Context): Promise<Response> => {
		return this.executeSafely(c, async () => {
			const body = await c.req.json();
			const dto = validate(loginSchema, body);
			const resultado = await this.loginUseCase.run(dto, contextoSesion(c));

			// Falta el segundo factor: solo se devuelve el desafío, sin cookie de sesión
			if ("requiere2fa" in resultado) return this.ok(c, resultado);

			const { accessToken, refreshToken, user } = resultado;
			guardarRefreshCookie(c, refreshToken);
			return this.ok(c, { accessToken, user });
		});
	};
}
