import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type {
	CambiarRolMiembroUseCase,
	ExpulsarMiembroUseCase,
	ListarMiembrosUseCase,
} from "../../../application/useCases/MiembroUseCases";
import {
	cambiarRolSchema,
	idParamSchema,
} from "../schemas/OrganizacionSchemas";

@injectable()
export class ListarMiembrosController extends BaseController {
	constructor(
		@inject("ListarMiembrosUseCase")
		private readonly useCase: ListarMiembrosUseCase,
	) {
		super();
	}

	run = (c: Context): Promise<Response> =>
		this.executeSafely(c, async () =>
			this.ok(c, await this.useCase.run(this.getActor(c))),
		);
}

@injectable()
export class CambiarRolMiembroController extends BaseController {
	constructor(
		@inject("CambiarRolMiembroUseCase")
		private readonly useCase: CambiarRolMiembroUseCase,
	) {
		super();
	}

	run = (c: Context): Promise<Response> =>
		this.executeSafely(c, async () => {
			const { id } = validate(idParamSchema, { id: c.req.param("id") });
			const { rol } = validate(cambiarRolSchema, await c.req.json());
			await this.useCase.run(id, rol, this.getActor(c));
			return c.body(null, 204);
		});
}

@injectable()
export class ExpulsarMiembroController extends BaseController {
	constructor(
		@inject("ExpulsarMiembroUseCase")
		private readonly useCase: ExpulsarMiembroUseCase,
	) {
		super();
	}

	run = (c: Context): Promise<Response> =>
		this.executeSafely(c, async () => {
			const { id } = validate(idParamSchema, { id: c.req.param("id") });
			await this.useCase.run(id, this.getActor(c));
			return c.body(null, 204);
		});
}
