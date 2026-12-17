import { inject, injectable } from "tsyringe";
import { type Actor, assertPuedeAcceder } from "@/core/shared/domain/Actor";
import { InsumoNotFoundError } from "../../domain/error/InsumoNotFoundError";
import type { InsumoRepository } from "../../domain/repository/InsumoRepository";

@injectable()
export class EliminarInsumoUseCase {
	constructor(
		@inject("InsumoRepository")
		private readonly insumoRepository: InsumoRepository,
	) {}

	public async run(id: number, actor: Actor): Promise<void> {
		const insumo = await this.insumoRepository.findById(id);
		if (!insumo) {
			throw new InsumoNotFoundError(id);
		}

		assertPuedeAcceder(
			actor,
			insumo.getOrganizacionId(),
			"No tienes permiso para eliminar este insumo",
		);
		await this.insumoRepository.delete(id);
	}
}
