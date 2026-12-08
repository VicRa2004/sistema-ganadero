import { inject, injectable } from "tsyringe";
import type { UserRepository } from "@/core/user/domain/repository/UserRepository";
import type { EnlacesCorreoService } from "../services/EnlacesCorreoService";

/** Envía el enlace de recuperación; responde igual si el correo no existe. */
@injectable()
export class SolicitarRecuperacionUseCase {
	constructor(
		@inject("UserRepository") private readonly userRepository: UserRepository,
		@inject("EnlacesCorreoService")
		private readonly enlaces: EnlacesCorreoService,
	) {}

	async run(email: string): Promise<void> {
		const user = await this.userRepository.findByEmail(email);
		if (user?.getIsActive()) await this.enlaces.enviarRecuperacion(user);
	}
}
