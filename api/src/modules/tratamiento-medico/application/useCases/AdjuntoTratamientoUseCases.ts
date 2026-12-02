import { inject, injectable } from "tsyringe";
import type { Actor } from "@/core/shared/domain/Actor";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { DocumentStorageService } from "@/core/shared/domain/services/DocumentStorageService";
import type { TratamientoMedicoRepository } from "../../domain/repository/TratamientoMedicoRepository";
import type { AdjuntoTratamientoOutputDto } from "../dtos/TratamientoMedicoDto";
import type { TratamientoAccessService } from "../services/TratamientoAccessService";

@injectable()
export class ListarAdjuntosTratamientoUseCase {
	constructor(
		@inject("TratamientoMedicoRepository")
		private readonly repository: TratamientoMedicoRepository,
		@inject("TratamientoAccessService")
		private readonly accessService: TratamientoAccessService,
	) {}

	public async run(
		id: number,
		actor: Actor,
	): Promise<AdjuntoTratamientoOutputDto[]> {
		await this.accessService.obtenerTratamiento(id, actor);
		const registros = await this.repository.findAdjuntos(id);
		return registros.map((r) => ({ ...r, fecha: r.fecha.toISOString() }));
	}
}

@injectable()
export class AgregarAdjuntoTratamientoUseCase {
	constructor(
		@inject("TratamientoMedicoRepository")
		private readonly repository: TratamientoMedicoRepository,
		@inject("TratamientoAccessService")
		private readonly accessService: TratamientoAccessService,
		@inject("DocumentStorageService")
		private readonly storage: DocumentStorageService,
	) {}

	public async run(
		id: number,
		file: File,
		actor: Actor,
	): Promise<AdjuntoTratamientoOutputDto> {
		await this.accessService.obtenerTratamiento(id, actor);
		const ruta = await this.storage.upload(file, "tratamientos");
		try {
			const registro = await this.repository.agregarAdjunto(id, {
				nombre: file.name.slice(0, 255),
				ruta,
			});
			return { ...registro, fecha: registro.fecha.toISOString() };
		} catch (error) {
			await this.storage.delete(ruta);
			throw error;
		}
	}
}

@injectable()
export class EliminarAdjuntoTratamientoUseCase {
	constructor(
		@inject("TratamientoMedicoRepository")
		private readonly repository: TratamientoMedicoRepository,
		@inject("TratamientoAccessService")
		private readonly accessService: TratamientoAccessService,
		@inject("DocumentStorageService")
		private readonly storage: DocumentStorageService,
	) {}

	public async run(id: number, adjuntoId: number, actor: Actor): Promise<void> {
		await this.accessService.obtenerTratamiento(id, actor);
		const ruta = await this.repository.eliminarAdjunto(id, adjuntoId);
		if (!ruta) throw new BaseError("El adjunto no fue encontrado", 404);
		await this.storage.delete(ruta);
	}
}
