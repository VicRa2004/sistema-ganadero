import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type {
	CrearRanchoUseCase,
	ListarMisRanchosUseCase,
	ListarRanchosUseCase,
} from "../../../application/useCases/RanchoUseCases";
import {
	crearRanchoSchema,
	listarRanchosQuerySchema,
} from "../schemas/OrganizacionSchemas";

@injectable()
export class ListarMisRanchosController extends BaseController {
	constructor(
		@inject("ListarMisRanchosUseCase")
		private readonly useCase: ListarMisRanchosUseCase,
	) {
		super();
	}

	run = (c: Context): Promise<Response> =>
		this.executeSafely(c, async () =>
			this.ok(c, await this.useCase.run(this.getUsuarioId(c))),
		);
}

@injectable()
export class ListarRanchosController extends BaseController {
	constructor(
		@inject("ListarRanchosUseCase")
		private readonly useCase: ListarRanchosUseCase,
	) {
		super();
	}

	run = (c: Context): Promise<Response> =>
		this.executeSafely(c, async () => {
			const filters = validate(listarRanchosQuerySchema, c.req.query());
			return this.ok(c, await this.useCase.run(this.getUsuarioId(c), filters));
		});
}

@injectable()
export class CrearRanchoController extends BaseController {
	constructor(
		@inject("CrearRanchoUseCase")
		private readonly useCase: CrearRanchoUseCase,
	) {
		super();
	}

	run = (c: Context): Promise<Response> =>
		this.executeSafely(c, async () => {
			const dto = validate(crearRanchoSchema, await c.req.json());
			return this.created(c, await this.useCase.run(dto, this.getUsuarioId(c)));
		});
}
