import { injectable, inject } from "tsyringe";
import type { RegisterDto } from "../dtos/RegisterDto";
import type { UserRepository } from "@/core/user/domain/repository/UserRepository";
import type { PasswordHasher } from "@/core/user/domain/service/PasswordHasher";
import { User } from "@/core/user/domain/User";
import type { TokenEmailRepository } from "../../domain/repository/TokenEmailRepository";
import type { EnlacesCorreoService } from "../services/EnlacesCorreoService";

/**
 * Registro público. La respuesta es la misma exista o no el correo (no se revela quién
 * tiene cuenta): siempre se envía un correo y la cuenta nueva queda sin verificar.
 */
@injectable()
export class RegisterUseCase {
	constructor(
		@inject("UserRepository") private readonly userRepository: UserRepository,
		@inject("PasswordHasher") private readonly passwordHasher: PasswordHasher,
		@inject("TokenEmailRepository")
		private readonly tokens: TokenEmailRepository,
		@inject("EnlacesCorreoService")
		private readonly enlaces: EnlacesCorreoService,
	) {}

	async run(dto: RegisterDto): Promise<void> {
		const existente = await this.userRepository.findByEmail(dto.email);
		// Se calcula siempre para que el tiempo de respuesta no delate si el correo existe
		const passwordHash = await this.passwordHasher.hash(dto.password);

		if (existente) {
			if (await this.tokens.estaVerificado(existente.getId())) {
				await this.enlaces.enviarAvisoCuentaExistente(existente);
			} else {
				await this.enlaces.enviarVerificacion(existente);
			}
			return;
		}

		const user = await this.userRepository.create(
			User.create(dto.name, dto.email, passwordHash, "USER"),
		);
		await this.tokens.marcarVerificado(user.getId(), false);
		await this.enlaces.enviarVerificacion(user);
	}
}
