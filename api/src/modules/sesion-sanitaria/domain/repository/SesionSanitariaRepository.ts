import type { HistorialSanitarioGanadoDto } from "../../application/dtos/SesionSanitariaDto";
import type { Pagination } from "@/core/shared/domain/Pagination";
import type { AplicacionSanitaria } from "../AplicacionSanitaria";
import type { SesionSanitaria } from "../SesionSanitaria";
import type { SesionSanitariaFilters } from "./SesionSanitariaFilters";

export interface SesionSanitariaRepository {
	save(sesion: SesionSanitaria): Promise<SesionSanitaria>;
	findById(id: number): Promise<SesionSanitaria | null>;
	find(filters: SesionSanitariaFilters): Promise<Pagination<SesionSanitaria>>;
	delete(id: number): Promise<void>;
	findAplicacionesByGanadoId(ganadoId: number): Promise<AplicacionSanitaria[]>;
	findHistorialByGanadoId?(
		ganadoId: number,
	): Promise<HistorialSanitarioGanadoDto[]>;
	addAplicacion(
		sesionId: number,
		aplicacion: AplicacionSanitaria,
	): Promise<AplicacionSanitaria>;
	marcarRealizadaSiProgramada?(id: number): Promise<boolean>;
}
