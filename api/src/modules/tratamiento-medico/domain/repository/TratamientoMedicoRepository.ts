import type { Pagination } from "@/core/shared/domain/Pagination";
import type { TratamientoMedico } from "../TratamientoMedico";
import type { TratamientoMedicoFilters } from "./TratamientoMedicoFilters";

export interface AdjuntoRegistro {
	id: number;
	nombre: string;
	ruta: string;
	fecha: Date;
}

export interface TratamientoMedicoRepository {
	save(tratamiento: TratamientoMedico): Promise<TratamientoMedico>;
	findById(id: number): Promise<TratamientoMedico | null>;
	find(
		filters: TratamientoMedicoFilters,
	): Promise<Pagination<TratamientoMedico>>;
	findByGanadoId(ganadoId: number): Promise<TratamientoMedico[]>;
	/** Adjuntos del tratamiento, del más reciente al más antiguo. */
	findAdjuntos(tratamientoId: number): Promise<AdjuntoRegistro[]>;
	agregarAdjunto(
		tratamientoId: number,
		adjunto: { nombre: string; ruta: string },
	): Promise<AdjuntoRegistro>;
	/** Borra el adjunto del tratamiento y devuelve su ruta; null si no existe. */
	eliminarAdjunto(
		tratamientoId: number,
		adjuntoId: number,
	): Promise<string | null>;
	delete(id: number): Promise<void>;
}
