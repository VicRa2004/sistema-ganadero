import { inject, injectable } from "tsyringe";
import type { Actor } from "@/core/shared/domain/Actor";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { TransactionRunner } from "@/core/shared/domain/services/TransactionRunner";
import type {
	MiembroRegistro,
	OrganizacionRepository,
} from "../../domain/repository/OrganizacionRepository";
import type { RolMiembro } from "../../domain/RolMiembro";
import { exigirDuenoPara, exigirGestor } from "../permisosMiembro";

/** Rol del miembro afectado, tras comprobar que el actor puede tocarlo. */
async function rolDelMiembro(
	repository: OrganizacionRepository,
	actor: Actor,
	usuarioId: number,
	nuevoRol?: RolMiembro,
): Promise<RolMiembro> {
	const rolActor = await exigirGestor(repository, actor);
	const rol = await repository.obtenerRol(actor.organizacionId, usuarioId);
	if (!rol) throw new BaseError("Esa persona no es miembro del rancho", 404);
	exigirDuenoPara(rolActor, rol, ...(nuevoRol ? [nuevoRol] : []));
	return rol;
}

/** Se comprueba después del cambio: si no queda ningún dueño activo, la transacción se revierte. */
async function exigirUnDueno(
	repository: OrganizacionRepository,
	organizacionId: number,
): Promise<void> {
	if ((await repository.contarDuenosActivos(organizacionId)) === 0) {
		throw new BaseError("El rancho debe conservar al menos un dueño", 409);
	}
}

@injectable()
export class ListarMiembrosUseCase {
	constructor(
		@inject("OrganizacionRepository")
		private readonly repository: OrganizacionRepository,
	) {}

	async run(actor: Actor): Promise<MiembroRegistro[]> {
		await exigirGestor(this.repository, actor);
		return this.repository.listarMiembros(actor.organizacionId);
	}
}

@injectable()
export class CambiarRolMiembroUseCase {
	constructor(
		@inject("OrganizacionRepository")
		private readonly repository: OrganizacionRepository,
		@inject("TransactionRunner")
		private readonly transactionRunner: TransactionRunner,
	) {}

	run(usuarioId: number, rol: RolMiembro, actor: Actor): Promise<void> {
		const { organizacionId } = actor;
		return this.transactionRunner.run(async () => {
			await this.repository.bloquear(organizacionId);
			const anterior = await rolDelMiembro(
				this.repository,
				actor,
				usuarioId,
				rol,
			);
			if (anterior === rol) return;

			await this.repository.cambiarRol(organizacionId, usuarioId, rol);
			if (anterior === "DUENO") {
				await exigirUnDueno(this.repository, organizacionId);
			}
			// Sus invitaciones pendientes se enviaron con permisos que ya no tiene
			if (anterior === "DUENO" || rol === "MIEMBRO") {
				await this.repository.revocarInvitaciones(organizacionId, {
					creadaPorId: usuarioId,
				});
			}
		});
	}
}

/** Corta el acceso de inmediato: la membresía se comprueba en cada petición. */
@injectable()
export class ExpulsarMiembroUseCase {
	constructor(
		@inject("OrganizacionRepository")
		private readonly repository: OrganizacionRepository,
		@inject("TransactionRunner")
		private readonly transactionRunner: TransactionRunner,
	) {}

	run(usuarioId: number, actor: Actor): Promise<void> {
		const { organizacionId } = actor;
		return this.transactionRunner.run(async () => {
			await this.repository.bloquear(organizacionId);
			const rol = await rolDelMiembro(this.repository, actor, usuarioId);

			await this.repository.eliminarMiembro(organizacionId, usuarioId);
			if (rol === "DUENO") {
				await exigirUnDueno(this.repository, organizacionId);
			}
			// Las invitaciones que repartió no deben servirle para volver a entrar
			await this.repository.revocarInvitaciones(organizacionId, {
				creadaPorId: usuarioId,
			});
		});
	}
}
