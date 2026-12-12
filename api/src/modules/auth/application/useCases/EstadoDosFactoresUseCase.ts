import { inject, injectable } from "tsyringe";
import type { DosFactoresRepository } from "../../domain/repository/DosFactoresRepository";

@injectable()
export class EstadoDosFactoresUseCase {
	constructor(
		@inject("DosFactoresRepository")
		private readonly dosFactores: DosFactoresRepository,
	) {}

	async run(
		userId: number,
	): Promise<{ activado: boolean; codigosRestantes: number }> {
		const estado = await this.dosFactores.obtener(userId);
		const activado = estado?.activado ?? false;
		return {
			activado,
			codigosRestantes: activado
				? await this.dosFactores.contarCodigosRestantes(userId)
				: 0,
		};
	}
}
