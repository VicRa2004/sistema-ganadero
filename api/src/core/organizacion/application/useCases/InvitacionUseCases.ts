import { inject, injectable } from "tsyringe";
import type { Actor } from "@/core/shared/domain/Actor";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { TransactionRunner } from "@/core/shared/domain/services/TransactionRunner";
import type { UserRepository } from "@/core/user/domain/repository/UserRepository";
import type { EnlacesCorreoService } from "@/modules/auth/application/services/EnlacesCorreoService";
import type {
	InvitacionRegistro,
	OrganizacionRepository,
} from "../../domain/repository/OrganizacionRepository";
import type { RolMiembro } from "../../domain/RolMiembro";
import { exigirDuenoPara, exigirGestor } from "../permisosMiembro";

const VALIDEZ_MS = 7 * 24 * 60 * 60 * 1000;

export class InvitacionInvalidaError extends BaseError {
	constructor() {
		super("La invitación no es válida, ya se usó o caducó", 400);
	}
}

@injectable()
export class ListarInvitacionesUseCase {
	constructor(
		@inject("OrganizacionRepository")
		private readonly repository: OrganizacionRepository,
	) {}

	async run(actor: Actor): Promise<InvitacionRegistro[]> {
		await exigirGestor(this.repository, actor);
		return this.repository.listarInvitaciones(actor.organizacionId);
	}
}

/** Invita a un correo. El token solo viaja en ese correo: ni quien invita lo ve. */
@injectable()
export class InvitarMiembroUseCase {
	constructor(
		@inject("OrganizacionRepository")
		private readonly repository: OrganizacionRepository,
		@inject("UserRepository") private readonly userRepository: UserRepository,
		@inject("EnlacesCorreoService")
		private readonly enlaces: EnlacesCorreoService,
		@inject("TransactionRunner")
		private readonly transactionRunner: TransactionRunner,
	) {}

	async run(
		dto: { email: string; rol: RolMiembro },
		actor: Actor,
	): Promise<InvitacionRegistro> {
		const { organizacionId } = actor;
		const { token, hash } = this.enlaces.nuevoToken();
		const cuenta = await this.userRepository.findByEmail(dto.email);

		const invitacion = await this.transactionRunner.run(async () => {
			await this.repository.bloquear(organizacionId);
			const rolActor = await exigirGestor(this.repository, actor);
			exigirDuenoPara(rolActor, dto.rol);
			if (
				cuenta &&
				(await this.repository.obtenerRol(organizacionId, cuenta.getId()))
			) {
				throw new BaseError("Esa persona ya es miembro del rancho", 409);
			}

			// Una invitación nueva sustituye a la anterior del mismo correo
			const anterior = (
				await this.repository.listarInvitaciones(organizacionId)
			).find((i) => i.email.toLowerCase() === dto.email.toLowerCase());
			if (anterior) exigirDuenoPara(rolActor, anterior.rol);
			await this.repository.revocarInvitaciones(organizacionId, {
				email: dto.email,
			});

			return this.repository.crearInvitacion({
				organizacionId,
				email: dto.email,
				rol: dto.rol,
				tokenHash: hash,
				expiraEn: new Date(Date.now() + VALIDEZ_MS),
				creadaPorId: actor.id,
			});
		});

		try {
			await this.enlaces.enviarInvitacion(invitacion, token);
		} catch {
			// Sin correo la invitación no sirve: se retira para no dejarla pendiente en la lista
			await this.repository.revocarInvitaciones(organizacionId, {
				id: invitacion.id,
			});
			throw new BaseError(
				"No se pudo enviar el correo de invitación, inténtalo de nuevo",
				502,
			);
		}
		return invitacion;
	}
}

@injectable()
export class RevocarInvitacionUseCase {
	constructor(
		@inject("OrganizacionRepository")
		private readonly repository: OrganizacionRepository,
	) {}

	async run(id: number, actor: Actor): Promise<void> {
		const rolActor = await exigirGestor(this.repository, actor);
		const invitacion = (
			await this.repository.listarInvitaciones(actor.organizacionId)
		).find((i) => i.id === id);
		if (!invitacion) {
			throw new BaseError("La invitación no existe o ya no está vigente", 404);
		}
		exigirDuenoPara(rolActor, invitacion.rol);
		await this.repository.revocarInvitaciones(actor.organizacionId, { id });
	}
}

export interface InvitacionPublicaDto {
	rancho: string;
	email: string;
	rol: RolMiembro;
	/** El correo ya tiene cuenta: se acepta iniciando sesión en vez de registrándose. */
	tieneCuenta: boolean;
}

/** Datos que ve quien abre el enlace (tener el token demuestra que recibió el correo). */
@injectable()
export class ConsultarInvitacionUseCase {
	constructor(
		@inject("OrganizacionRepository")
		private readonly repository: OrganizacionRepository,
		@inject("UserRepository") private readonly userRepository: UserRepository,
		@inject("EnlacesCorreoService")
		private readonly enlaces: EnlacesCorreoService,
	) {}

	async run(token: string): Promise<InvitacionPublicaDto> {
		const invitacion = await this.repository.buscarInvitacionVigente(
			this.enlaces.hash(token),
		);
		if (!invitacion) throw new InvitacionInvalidaError();
		return {
			rancho: invitacion.organizacionNombre,
			email: invitacion.email,
			rol: invitacion.rol,
			tieneCuenta:
				(await this.userRepository.findByEmail(invitacion.email)) !== null,
		};
	}
}

/** Acepta la invitación con una cuenta que ya existe. */
@injectable()
export class AceptarInvitacionUseCase {
	constructor(
		@inject("OrganizacionRepository")
		private readonly repository: OrganizacionRepository,
		@inject("UserRepository") private readonly userRepository: UserRepository,
		@inject("EnlacesCorreoService")
		private readonly enlaces: EnlacesCorreoService,
		@inject("TransactionRunner")
		private readonly transactionRunner: TransactionRunner,
	) {}

	async run(token: string, usuarioId: number): Promise<{ id: number }> {
		const invitacion = await this.repository.buscarInvitacionVigente(
			this.enlaces.hash(token),
		);
		if (!invitacion) throw new InvitacionInvalidaError();

		const user = await this.userRepository.findById(usuarioId);
		if (
			!user?.getIsActive() ||
			user.getEmail().toLowerCase() !== invitacion.email.toLowerCase()
		) {
			throw new BaseError(
				"La invitación es para otro correo: inicia sesión con la cuenta invitada",
				403,
			);
		}

		await this.transactionRunner.run(async () => {
			if (!(await this.repository.consumirInvitacion(invitacion.id))) {
				throw new InvitacionInvalidaError();
			}
			await this.repository.agregarMiembro(
				invitacion.organizacionId,
				usuarioId,
				invitacion.rol,
			);
		});
		return { id: invitacion.organizacionId };
	}
}
