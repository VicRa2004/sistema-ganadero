import { inject, injectable } from "tsyringe";
import { puedeAcceder } from "@/core/shared/domain/Actor";
import type { Actor } from "@/core/shared/domain/Actor";
import { PropietarioNotFoundError } from "@/modules/propietario/domain/error/PropietarioNotFoundError";
import type { PropietarioRepository } from "@/modules/propietario/domain/repository/PropietarioRepository";
import { TerrenoNotFoundError } from "@/modules/terreno/domain/error/TerrenoNotFoundError";
import type { Terreno } from "@/modules/terreno/domain/Terreno";
import type { TerrenoRepository } from "@/modules/terreno/domain/repository/TerrenoRepository";
import type { Propietario } from "@/modules/propietario/domain/Propietario";
import type { Ganado } from "../../domain/Ganado";
import { GanadoNotFoundError } from "../../domain/error/GanadoNotFoundError";
import type { GanadoRepository } from "../../domain/repository/GanadoRepository";

/**
 * Centraliza la regla de propiedad del ganado: solo se opera el del rancho activo.
 * Para quien no tiene acceso el recurso "no existe" (404), así no se revela la
 * existencia de datos ajenos.
 */
@injectable()
export class GanadoAccessService {
	constructor(
		@inject("GanadoRepository")
		private readonly ganadoRepository: GanadoRepository,
		@inject("TerrenoRepository")
		private readonly terrenoRepository: TerrenoRepository,
		@inject("PropietarioRepository")
		private readonly propietarioRepository: PropietarioRepository,
	) {}

	public async obtenerGanado(id: number, actor: Actor): Promise<Ganado> {
		const ganado = await this.ganadoRepository.findById(id);
		if (!ganado || !puedeAcceder(actor, ganado.getOrganizacionId())) {
			throw new GanadoNotFoundError(id);
		}
		return ganado;
	}

	public async obtenerTerreno(
		terrenoId: number,
		actor: Actor,
	): Promise<Terreno> {
		const terreno = await this.terrenoRepository.findById(terrenoId);
		if (!terreno || !puedeAcceder(actor, terreno.getOrganizacionId())) {
			throw new TerrenoNotFoundError(terrenoId);
		}
		return terreno;
	}

	public async obtenerPropietario(
		propietarioId: number,
		actor: Actor,
	): Promise<Propietario> {
		const propietario =
			await this.propietarioRepository.findById(propietarioId);
		if (!propietario || !puedeAcceder(actor, propietario.getOrganizacionId())) {
			throw new PropietarioNotFoundError(propietarioId);
		}
		return propietario;
	}
}
