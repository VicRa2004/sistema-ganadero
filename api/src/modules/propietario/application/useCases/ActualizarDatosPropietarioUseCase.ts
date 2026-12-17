import { inject, injectable } from "tsyringe";
import type { Actor } from "@/core/shared/domain/Actor";
import { puedeAcceder } from "@/core/shared/domain/Actor";
import type { ImageStorageService } from "@/core/shared/domain/services/ImageStorageService";
import { PropietarioDuplicateEmailError } from "../../domain/error/PropietarioDuplicateEmailError";
import { PropietarioNotFoundError } from "../../domain/error/PropietarioNotFoundError";
import type { PropietarioRepository } from "../../domain/repository/PropietarioRepository";
import type {
	ActualizarPropietarioInputDto,
	PropietarioOutputDto,
} from "../dtos/PropietarioDto";
import type { PropietarioMapper } from "../mappers/PropietarioMapper";

@injectable()
export class ActualizarDatosPropietarioUseCase {
	constructor(
		@inject("PropietarioRepository")
		private readonly propietarioRepository: PropietarioRepository,
		@inject("PropietarioMapper")
		private readonly mapper: PropietarioMapper,
		@inject("ImageStorageService")
		private readonly imageStorageService: ImageStorageService,
	) {}

	public async run(
		id: number,
		dto: ActualizarPropietarioInputDto,
		actor: Actor,
	): Promise<PropietarioOutputDto> {
		const propietario = await this.propietarioRepository.findById(id);
		if (!propietario || !puedeAcceder(actor, propietario.getOrganizacionId())) {
			throw new PropietarioNotFoundError(id);
		}

		if (dto.correo !== undefined && dto.correo !== propietario.getCorreo()) {
			if (dto.correo && dto.correo.trim() !== "") {
				const existing = await this.propietarioRepository.findByEmail(
					dto.correo,
					propietario.getOrganizacionId(),
				);
				if (existing && existing.getId() !== id) {
					throw new PropietarioDuplicateEmailError(dto.correo);
				}
			}
		}

		let imagenMarcaPath = propietario.getImagenMarca();

		if (dto.imagenMarca && dto.imagenMarca instanceof File) {
			// Si tiene una imagen previa, la eliminamos
			if (imagenMarcaPath) {
				await this.imageStorageService.delete(imagenMarcaPath);
			}
			// Subimos la nueva imagen
			imagenMarcaPath = await this.imageStorageService.upload(
				dto.imagenMarca,
				"propietarios",
			);
		} else if (dto.imagenMarca === null) {
			// Si el cliente pide explícitamente borrar la marca
			if (imagenMarcaPath) {
				await this.imageStorageService.delete(imagenMarcaPath);
			}
			imagenMarcaPath = null;
		}

		const nombre =
			dto.nombre !== undefined ? dto.nombre : propietario.getNombre();
		const telefono =
			dto.telefono !== undefined ? dto.telefono : propietario.getTelefono();
		const correo =
			dto.correo !== undefined ? dto.correo : propietario.getCorreo();

		propietario.actualizar(nombre, telefono, correo, imagenMarcaPath);

		const updated = await this.propietarioRepository.save(propietario);
		return this.mapper.toDto(updated);
	}
}
