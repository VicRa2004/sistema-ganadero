import { inject, injectable } from "tsyringe";
import type { Actor } from "@/core/shared/domain/Actor";
import type { GanadoAccessService } from "../services/GanadoAccessService";
import type { GanadoLinajeService } from "../services/GanadoLinajeService";
import type { ImageStorageService } from "@/core/shared/domain/services/ImageStorageService";
import { GanadoDuplicateIdentificadorError } from "../../domain/error/GanadoDuplicateIdentificadorError";
import type { GanadoRepository } from "../../domain/repository/GanadoRepository";
import type {
	ActualizarGanadoInputDto,
	GanadoOutputDto,
} from "../dtos/GanadoDto";
import type { GanadoMapper } from "../mappers/GanadoMapper";

// Repositorios externos para validación
import type { RazaRepository } from "@/modules/raza/domain/repository/RazaRepository";

// Errores externos
import { RazaNotFoundError } from "@/modules/raza/domain/error/RazaNotFoundError";

import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { MotivoBajaRepository } from "../../domain/repository/MotivoBajaRepository";

@injectable()
export class ActualizarGanadoUseCase {
	constructor(
		@inject("GanadoRepository")
		private readonly ganadoRepository: GanadoRepository,
		@inject("RazaRepository")
		private readonly razaRepository: RazaRepository,
		@inject("GanadoAccessService")
		private readonly accessService: GanadoAccessService,
		@inject("GanadoLinajeService")
		private readonly linajeService: GanadoLinajeService,
		@inject("MotivoBajaRepository")
		private readonly motivoBajaRepository: MotivoBajaRepository,
		@inject("GanadoMapper")
		private readonly mapper: GanadoMapper,
		@inject("ImageStorageService")
		private readonly imageStorageService: ImageStorageService,
	) {}

	public async run(
		id: number,
		dto: ActualizarGanadoInputDto,
		actor: Actor,
	): Promise<GanadoOutputDto> {
		// 1. Validar que el ganado exista y pertenezca al usuario
		const ganado = await this.accessService.obtenerGanado(id, actor);

		// Determinar valores finales
		const nuevoIdentificador = dto.identificador ?? ganado.getIdentificador();
		const pesoAnterior = ganado.getPeso();
		const nuevoPeso = dto.peso ?? pesoAnterior;
		const nuevaFechaNacimiento = dto.fechaNacimiento
			? new Date(dto.fechaNacimiento)
			: ganado.getFechaNacimiento();
		const nuevoSexo = dto.sexo ?? ganado.getSexo();
		const nuevaRazaId = dto.razaId ?? ganado.getRazaId();
		const nuevoTerrenoId = dto.terrenoId ?? ganado.getTerrenoId();
		const nuevoPropietarioId = dto.propietarioId ?? ganado.getPropietarioId();
		const nuevoPadreId =
			dto.padreId !== undefined ? dto.padreId : ganado.getPadreId();
		const nuevaMadreId =
			dto.madreId !== undefined ? dto.madreId : ganado.getMadreId();

		// 2. Validar que el identificador no esté duplicado en otro ganado
		if (dto.identificador && dto.identificador !== ganado.getIdentificador()) {
			const existing = await this.ganadoRepository.findByIdentificador(
				dto.identificador,
				actor.organizacionId,
			);
			if (existing && existing.getId() !== id) {
				throw new GanadoDuplicateIdentificadorError(dto.identificador);
			}
		}

		// 3. Validar que la raza exista si se cambió
		if (dto.razaId && dto.razaId !== ganado.getRazaId()) {
			const raza = await this.razaRepository.findById(dto.razaId);
			if (!raza) {
				throw new RazaNotFoundError(dto.razaId);
			}
		}

		// 4. Validar que el terreno exista si se cambió
		if (dto.terrenoId && dto.terrenoId !== ganado.getTerrenoId()) {
			await this.accessService.obtenerTerreno(dto.terrenoId, actor);
		}

		// 5. Validar que el propietario exista si se cambió
		if (dto.propietarioId && dto.propietarioId !== ganado.getPropietarioId()) {
			await this.accessService.obtenerPropietario(dto.propietarioId, actor);
		}

		// 6. Validar padre y madre (sexo, edad mínima, sin ciclos genealógicos)
		if (
			nuevoPadreId !== ganado.getPadreId() ||
			nuevaMadreId !== ganado.getMadreId() ||
			dto.fechaNacimiento !== undefined
		) {
			await this.linajeService.validarPadres({
				ganadoId: id,
				fechaNacimientoCria: nuevaFechaNacimiento,
				padreId: nuevoPadreId,
				madreId: nuevaMadreId,
				actor,
			});
		}

		// 8. Validar información de baja si se proporcionó
		if (dto.motivoBajaId !== undefined || dto.fechaBaja !== undefined) {
			if (
				ganado.estaActivo() &&
				dto.motivoBajaId !== undefined &&
				dto.motivoBajaId !== null
			) {
				throw new BaseError(
					"El motivo de baja solo se puede agregar cuando el ganado ya está dado de baja",
					400,
				);
			}
			if (!ganado.estaActivo()) {
				const nuevoMotivoBajaId =
					dto.motivoBajaId !== undefined
						? dto.motivoBajaId
						: ganado.getMotivoBajaId();
				if (nuevoMotivoBajaId !== null) {
					const motivo =
						await this.motivoBajaRepository.findById(nuevoMotivoBajaId);
					if (!motivo) {
						throw new BaseError(
							`Motivo de baja con ID ${nuevoMotivoBajaId} no fue encontrado`,
							404,
						);
					}
				}
				const nuevaFechaBaja =
					dto.fechaBaja !== undefined
						? dto.fechaBaja
							? new Date(dto.fechaBaja)
							: null
						: ganado.getFechaBaja();
				ganado.actualizarInformacionBaja(nuevaFechaBaja, nuevoMotivoBajaId);
			}
		}

		// 9. Manejar imagen
		if (dto.imagenGanado && dto.imagenGanado instanceof File) {
			// Eliminar imagen anterior si existe
			const imagenAnterior = ganado.getImagenGanado();
			if (imagenAnterior) {
				try {
					await this.imageStorageService.delete(imagenAnterior);
				} catch {
					// No falla si la imagen anterior no existe
				}
			}
			const nuevaRuta = await this.imageStorageService.upload(
				dto.imagenGanado,
				"ganados",
			);
			ganado.setImagenGanado(nuevaRuta);
		}

		// 10. Actualizar modelo de dominio
		ganado.actualizar(
			nuevoIdentificador,
			nuevoPeso,
			nuevaFechaNacimiento,
			nuevoSexo,
			nuevaRazaId,
			nuevoTerrenoId,
			nuevoPropietarioId,
			nuevoPadreId,
			nuevaMadreId,
			dto.procedencia,
		);

		// 11. Guardar cambios
		let saved = await this.ganadoRepository.save(ganado);

		// Un cambio de peso se registra como un pesaje más del historial
		if (nuevoPeso !== pesoAnterior) {
			saved = await this.ganadoRepository.registrarPesaje(id, {
				peso: nuevoPeso,
				fecha: new Date(),
				observaciones: null,
			});
		}
		return this.mapper.toDto(saved);
	}
}
