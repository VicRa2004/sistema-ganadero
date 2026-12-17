import { inject, injectable } from "tsyringe";
import type { Actor } from "@/core/shared/domain/Actor";
import type { NotificacionRepository } from "../../domain/repository/NotificacionRepository";

@injectable()
export class MarcarTodasLeidasUseCase {
	constructor(
		@inject("NotificacionRepository")
		private readonly repository: NotificacionRepository,
	) {}

	public async run(actor: Actor): Promise<{ actualizadas: number }> {
		const actualizadas = await this.repository.marcarTodasLeidas(
			actor.id,
			actor.organizacionId,
		);
		return { actualizadas };
	}
}
