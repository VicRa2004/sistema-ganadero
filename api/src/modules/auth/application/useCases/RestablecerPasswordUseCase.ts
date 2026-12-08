import { inject, injectable } from "tsyringe";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { UserRepository } from "@/core/user/domain/repository/UserRepository";
import type { PasswordHasher } from "@/core/user/domain/service/PasswordHasher";
import type { LoginAttemptRepository } from "../../domain/repository/LoginAttemptRepository";
import type { RefreshTokenRepository } from "../../domain/repository/RefreshTokenRepository";
import type { TokenEmailRepository } from "../../domain/repository/TokenEmailRepository";
import type { EnlacesCorreoService } from "../services/EnlacesCorreoService";

@injectable()
export class RestablecerPasswordUseCase {
	constructor(
		@inject("UserRepository") private readonly userRepository: UserRepository,
		@inject("PasswordHasher") private readonly passwordHasher: PasswordHasher,
		@inject("TokenEmailRepository")
		private readonly tokens: TokenEmailRepository,
		@inject("EnlacesCorreoService")
		private readonly enlaces: EnlacesCorreoService,
		@inject("RefreshTokenRepository")
		private readonly refreshTokens: RefreshTokenRepository,
		@inject("LoginAttemptRepository")
		private readonly loginAttempts: LoginAttemptRepository,
	) {}

	/** Cambia la contraseña, cierra todas las sesiones y desbloquea la cuenta. */
	async run(token: string, password: string): Promise<void> {
		const userId = await this.tokens.consumir(
			this.enlaces.hash(token),
			"RECUPERACION",
		);
		const user = userId ? await this.userRepository.findById(userId) : null;
		if (!user) throw new BaseError("El enlace no es válido o caducó", 400);

		user.cambiarPasswordHash(await this.passwordHasher.hash(password));
		await this.userRepository.update(user);
		await this.refreshTokens.revokeAllByUserId(user.getId());
		await this.loginAttempts.reiniciar(user.getId());
		// Quien recibe el enlace demuestra que el correo es suyo
		await this.tokens.marcarVerificado(user.getId(), true);
	}
}
