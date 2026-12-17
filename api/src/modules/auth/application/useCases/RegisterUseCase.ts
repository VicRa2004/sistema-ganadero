import { inject, injectable } from "tsyringe";
import { InvitacionInvalidaError } from "@/core/organizacion/application/useCases/InvitacionUseCases";
import type { OrganizacionRepository } from "@/core/organizacion/domain/repository/OrganizacionRepository";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { TransactionRunner } from "@/core/shared/domain/services/TransactionRunner";
import type { UserRepository } from "@/core/user/domain/repository/UserRepository";
import type { PasswordHasher } from "@/core/user/domain/service/PasswordHasher";
import { User } from "@/core/user/domain/User";
import type { RegisterDto } from "../dtos/RegisterDto";
import type { EnlacesCorreoService } from "../services/EnlacesCorreoService";

/**
 * Registro solo con invitación: no hay registro público. El correo sale de la invitación, así
 * que la cuenta queda verificada (quien tiene el token recibió el correo).
 */
@injectable()
export class RegisterUseCase {
	constructor(
		@inject("UserRepository") private readonly userRepository: UserRepository,
		@inject("PasswordHasher") private readonly passwordHasher: PasswordHasher,
		@inject("EnlacesCorreoService")
		private readonly enlaces: EnlacesCorreoService,
		@inject("OrganizacionRepository")
		private readonly organizaciones: OrganizacionRepository,
		@inject("TransactionRunner")
		private readonly transactionRunner: TransactionRunner,
	) {}

	async run(dto: RegisterDto): Promise<void> {
		const invitacion = await this.organizaciones.buscarInvitacionVigente(
			this.enlaces.hash(dto.token),
		);
		if (!invitacion) throw new InvitacionInvalidaError();
		if (await this.userRepository.findByEmail(invitacion.email)) {
			throw new BaseError(
				"Ese correo ya tiene cuenta: inicia sesión para aceptar la invitación",
				409,
			);
		}
		const passwordHash = await this.passwordHasher.hash(dto.password);

		await this.transactionRunner.run(async () => {
			if (!(await this.organizaciones.consumirInvitacion(invitacion.id))) {
				throw new InvitacionInvalidaError();
			}
			const user = await this.userRepository.create(
				User.create(dto.name, invitacion.email, passwordHash, "USER"),
			);
			await this.organizaciones.agregarMiembro(
				invitacion.organizacionId,
				user.getId(),
				invitacion.rol,
			);
		});
	}
}
