import { inject, injectable } from "tsyringe";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { Pagination } from "@/core/shared/domain/Pagination";
import type { TransactionRunner } from "@/core/shared/domain/services/TransactionRunner";
import type { UserRepository } from "@/core/user/domain/repository/UserRepository";
import type { PasswordHasher } from "@/core/user/domain/service/PasswordHasher";
import { User } from "@/core/user/domain/User";
import type { EnlacesCorreoService } from "@/modules/auth/application/services/EnlacesCorreoService";
import type {
	OrganizacionRepository,
	RanchoDeUsuario,
	RanchoRegistro,
} from "../../domain/repository/OrganizacionRepository";

async function exigirAdminPlataforma(
	repository: OrganizacionRepository,
	usuarioId: number,
): Promise<void> {
	const acceso = await repository.obtenerAcceso(usuarioId);
	if (!acceso?.activo || !acceso.esAdminPlataforma) {
		throw new BaseError(
			"Solo el administrador de la plataforma puede gestionar ranchos",
			403,
		);
	}
}

/** Ranchos a los que pertenece la cuenta. */
@injectable()
export class ListarMisRanchosUseCase {
	constructor(
		@inject("OrganizacionRepository")
		private readonly repository: OrganizacionRepository,
	) {}

	run(usuarioId: number): Promise<RanchoDeUsuario[]> {
		return this.repository.listarDeUsuario(usuarioId);
	}
}

/** Todos los ranchos, para el ADMIN de la plataforma. No da acceso a sus datos. */
@injectable()
export class ListarRanchosUseCase {
	constructor(
		@inject("OrganizacionRepository")
		private readonly repository: OrganizacionRepository,
	) {}

	async run(
		usuarioId: number,
		filters: { page: number; limit: number },
	): Promise<Pagination<RanchoRegistro>> {
		await exigirAdminPlataforma(this.repository, usuarioId);
		return this.repository.listar(filters);
	}
}

export interface CrearRanchoInputDto {
	nombre: string;
	dueno: { nombre: string; email: string };
}

/** Alta de un rancho con su dueño. Si la cuenta del dueño no existe, se crea y elige contraseña por correo. */
@injectable()
export class CrearRanchoUseCase {
	constructor(
		@inject("OrganizacionRepository")
		private readonly repository: OrganizacionRepository,
		@inject("UserRepository") private readonly userRepository: UserRepository,
		@inject("PasswordHasher") private readonly passwordHasher: PasswordHasher,
		@inject("EnlacesCorreoService")
		private readonly enlaces: EnlacesCorreoService,
		@inject("TransactionRunner")
		private readonly transactionRunner: TransactionRunner,
	) {}

	async run(
		dto: CrearRanchoInputDto,
		usuarioId: number,
	): Promise<{ id: number; nombre: string; cuentaCreada: boolean }> {
		await exigirAdminPlataforma(this.repository, usuarioId);

		const existente = await this.userRepository.findByEmail(dto.dueno.email);
		if (existente && !existente.getIsActive()) {
			throw new BaseError("La cuenta del dueño está desactivada", 409);
		}
		// Contraseña que nadie conoce: el dueño elige la suya con el enlace del correo
		const hashInutilizable = existente
			? ""
			: await this.passwordHasher.hash(this.enlaces.nuevoToken().token);

		const { rancho, dueno } = await this.transactionRunner.run(async () => {
			const dueno =
				existente ??
				(await this.userRepository.create(
					User.create(
						dto.dueno.nombre,
						dto.dueno.email,
						hashInutilizable,
						"USER",
					),
				));
			const rancho = await this.repository.crear(dto.nombre);
			await this.repository.agregarMiembro(rancho.id, dueno.getId(), "DUENO");
			return { rancho, dueno };
		});

		if (!existente) await this.enlaces.enviarAltaRancho(dueno, rancho.nombre);
		return { ...rancho, cuentaCreada: !existente };
	}
}
