import { injectable, inject } from "tsyringe";
import { ValidationError } from "@/core/shared/domain/error/ValidationError";
import { UserNotFoundError } from "../../domain/error/UserNotFoundError";
import type { UserRepository } from "../../domain/repository/UserRepository";

@injectable()
export class DeleteUserUseCase {
	constructor(
		@inject("UserRepository") private readonly userRepository: UserRepository,
	) {}

	async run(id: number, actorId?: number) {
		if (actorId !== undefined && actorId === id) {
			throw new ValidationError("No puedes eliminar tu propia cuenta");
		}
		const user = await this.userRepository.findById(id);
		if (!user) {
			throw new UserNotFoundError();
		}
		await this.userRepository.delete(id);
	}
}
