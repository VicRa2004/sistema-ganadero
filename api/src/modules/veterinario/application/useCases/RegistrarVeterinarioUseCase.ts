import { inject, injectable } from "tsyringe";
import type { Actor } from "@/core/shared/domain/Actor";
import { Veterinario } from "../../domain/Veterinario";
import { VeterinarioDuplicateCedulaError } from "../../domain/error/VeterinarioDuplicateCedulaError";
import type { VeterinarioRepository } from "../../domain/repository/VeterinarioRepository";
import type {
	RegistrarVeterinarioInputDto,
	VeterinarioOutputDto,
} from "../dtos/VeterinarioDto";
import type { VeterinarioMapper } from "../mappers/VeterinarioMapper";

@injectable()
export class RegistrarVeterinarioUseCase {
	constructor(
		@inject("VeterinarioRepository")
		private readonly repository: VeterinarioRepository,
		@inject("VeterinarioMapper")
		private readonly mapper: VeterinarioMapper,
	) {}

	public async run(
		dto: RegistrarVeterinarioInputDto,
		actor: Actor,
	): Promise<VeterinarioOutputDto> {
		const existing = await this.repository.findByCedula(
			dto.cedulaProfesional,
			actor.organizacionId,
		);
		if (existing) {
			throw new VeterinarioDuplicateCedulaError(dto.cedulaProfesional);
		}

		const veterinario = Veterinario.create(
			dto.nombre,
			dto.telefono,
			dto.cedulaProfesional,
			actor.id,
			actor.organizacionId,
			dto.especialidad ?? null,
		);

		const saved = await this.repository.save(veterinario);
		return this.mapper.toDto(saved);
	}
}
