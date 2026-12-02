import { inject, injectable } from "tsyringe";
import type { Actor } from "@/core/shared/domain/Actor";
import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { ImageStorageService } from "@/core/shared/domain/services/ImageStorageService";
import type { GanadoRepository } from "../../domain/repository/GanadoRepository";
import type { FotoGanadoOutputDto } from "../dtos/GanadoDto";
import type { GanadoAccessService } from "../services/GanadoAccessService";

@injectable()
export class ListarFotosGanadoUseCase {
	constructor(
		@inject("GanadoRepository")
		private readonly repository: GanadoRepository,
		@inject("GanadoAccessService")
		private readonly accessService: GanadoAccessService,
	) {}

	public async run(id: number, actor: Actor): Promise<FotoGanadoOutputDto[]> {
		await this.accessService.obtenerGanado(id, actor);
		const registros = await this.repository.findFotos(id);
		return registros.map((r) => ({ ...r, fecha: r.fecha.toISOString() }));
	}
}

@injectable()
export class AgregarFotoGanadoUseCase {
	constructor(
		@inject("GanadoRepository")
		private readonly repository: GanadoRepository,
		@inject("GanadoAccessService")
		private readonly accessService: GanadoAccessService,
		@inject("ImageStorageService")
		private readonly storage: ImageStorageService,
	) {}

	public async run(
		id: number,
		file: File,
		actor: Actor,
	): Promise<FotoGanadoOutputDto> {
		await this.accessService.obtenerGanado(id, actor);
		const ruta = await this.storage.upload(file, "ganados");
		try {
			const registro = await this.repository.agregarFoto(id, ruta);
			return { ...registro, fecha: registro.fecha.toISOString() };
		} catch (error) {
			await this.storage.delete(ruta);
			throw error;
		}
	}
}

@injectable()
export class EliminarFotoGanadoUseCase {
	constructor(
		@inject("GanadoRepository")
		private readonly repository: GanadoRepository,
		@inject("GanadoAccessService")
		private readonly accessService: GanadoAccessService,
		@inject("ImageStorageService")
		private readonly storage: ImageStorageService,
	) {}

	public async run(id: number, fotoId: number, actor: Actor): Promise<void> {
		await this.accessService.obtenerGanado(id, actor);
		const ruta = await this.repository.eliminarFoto(id, fotoId);
		if (!ruta) throw new BaseError("La foto no fue encontrada", 404);
		await this.storage.delete(ruta);
	}
}
