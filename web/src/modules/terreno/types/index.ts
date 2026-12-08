export interface PaginatedResponse<T> {
	data: T[];
	page: number;
	totalItems: number;
	totalPages: number;
}

/** Polígono GeoJSON: anillos de puntos [lng, lat]. */
export interface Poligono {
	type: "Polygon";
	coordinates: [number, number][][];
}

export interface RotacionTerrenoDto {
	id: number;
	nombre: string;
	extensionHectareas: number;
	capacidadMaxima: number;
	poligono: Poligono | null;
	cabezas: number;
	estado: "OCUPADO" | "DESCANSO";
	desde: string | null;
	dias: number | null;
}

export interface TerrenoDto {
	id: number;
	nombre: string;
	ubicacion: string;
	extensionHectareas: number;
	capacidadMaxima: number;
	imagenTerreno: string | null;
	poligono: Poligono | null;
}

export interface TerrenoCapacidadDto {
	id: number;
	nombre: string;
	capacidadMaxima: number;
	cabezasGanadoActuales: number;
	espacioDisponible: number;
}

export interface RegistrarTerrenoInput {
	nombre: string;
	ubicacion: string;
	extensionHectareas: number;
	capacidadMaxima: number;
	imagenTerreno?: File | null;
	poligono?: Poligono | null;
}

export interface ActualizarTerrenoInput {
	nombre?: string;
	ubicacion?: string;
	extensionHectareas?: number;
	capacidadMaxima?: number;
	imagenTerreno?: File | string | null;
	poligono?: Poligono | null;
}
