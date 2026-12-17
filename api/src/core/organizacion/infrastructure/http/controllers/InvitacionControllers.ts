import type { Context } from "hono";
import { inject, injectable } from "tsyringe";
import { BaseController } from "@/core/shared/infrastructure/http/base.controller";
import { validate } from "@/core/shared/infrastructure/libs/validate";
import type {
	AceptarInvitacionUseCase,
	ConsultarInvitacionUseCase,
	InvitarMiembroUseCase,
	ListarInvitacionesUseCase,
	RevocarInvitacionUseCase,
} from "../../../application/useCases/InvitacionUseCases";
import {
	idParamSchema,
	invitarSchema,
	tokenInvitacionSchema,
} from "../schemas/OrganizacionSchemas";

@injectable()
export class ListarInvitacionesController extends BaseController {
	constructor(
		@inject("ListarInvitacionesUseCase")
		private readonly useCase: ListarInvitacionesUseCase,
	) {
		super();
	}

	run = (c: Context): Promise<Response> =>
		this.executeSafely(c, async () =>
			this.ok(c, await this.useCase.run(this.getActor(c))),
		);
}

@injectable()
export class InvitarMiembroController extends BaseController {
	constructor(
		@inject("InvitarMiembroUseCase")
		private readonly useCase: InvitarMiembroUseCase,
	) {
		super();
	}

	run = (c: Context): Promise<Response> =>
		this.executeSafely(c, async () => {
			const dto = validate(invitarSchema, await c.req.json());
			return this.created(c, await this.useCase.run(dto, this.getActor(c)));
		});
}

@injectable()
export class RevocarInvitacionController extends BaseController {
	constructor(
		@inject("RevocarInvitacionUseCase")
		private readonly useCase: RevocarInvitacionUseCase,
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

/** Público: el token va en el cuerpo para que no quede en los logs de acceso. */
@injectable()
export class ConsultarInvitacionController extends BaseController {
	constructor(
		@inject("ConsultarInvitacionUseCase")
		private readonly useCase: ConsultarInvitacionUseCase,
	) {
		super();
	}

	run = (c: Context): Promise<Response> =>
		this.executeSafely(c, async () => {
			const { token } = validate(tokenInvitacionSchema, await c.req.json());
			return this.ok(c, await this.useCase.run(token));
		});
}

@injectable()
export class AceptarInvitacionController extends BaseController {
	constructor(
		@inject("AceptarInvitacionUseCase")
		private readonly useCase: AceptarInvitacionUseCase,
	) {
		super();
	}

	run = (c: Context): Promise<Response> =>
		this.executeSafely(c, async () => {
			const { token } = validate(tokenInvitacionSchema, await c.req.json());
			return this.ok(c, await this.useCase.run(token, this.getUsuarioId(c)));
		});
}
