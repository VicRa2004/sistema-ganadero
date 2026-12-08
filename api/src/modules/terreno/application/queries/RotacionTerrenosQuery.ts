import type { Actor } from "@/core/shared/domain/Actor";
import type { Poligono } from "../../domain/Poligono";

export interface RotacionTerrenoDto {
	id: number;
	nombre: string;
	extensionHectareas: number;
	capacidadMaxima: number;
	poligono: Poligono | null;
	cabezas: number;
	/** OCUPADO con animales; DESCANSO vacío (desde puede ser null si nunca se usó). */
	estado: "OCUPADO" | "DESCANSO";
	desde: string | null;
	dias: number | null;
}

export interface RotacionTerrenosQuery {
	listar(actor: Actor): Promise<RotacionTerrenoDto[]>;
}
