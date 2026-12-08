import type { Poligono } from "@/modules/terreno/types";

const RADIO_TIERRA_M = 6378137;
const rad = (g: number) => (g * Math.PI) / 180;

function areaAnillo(anillo: [number, number][]): number {
	let total = 0;
	for (let i = 1; i < anillo.length; i++) {
		const [lng1, lat1] = anillo[i - 1] as [number, number];
		const [lng2, lat2] = anillo[i] as [number, number];
		total += rad(lng2 - lng1) * (2 + Math.sin(rad(lat1)) + Math.sin(rad(lat2)));
	}
	return Math.abs((total * RADIO_TIERRA_M * RADIO_TIERRA_M) / 2);
}

/** Copia de api/src/modules/terreno/domain/Poligono.ts: la API recalcula al guardar. */
export function hectareasDePoligono(poligono: Poligono): number {
	const [exterior, ...huecos] = poligono.coordinates;
	const m2 =
		areaAnillo(exterior ?? []) - huecos.reduce((s, h) => s + areaAnillo(h), 0);
	return Math.round((m2 / 10000) * 100) / 100;
}

/** Puntos [lat, lng] de Leaflet → polígono GeoJSON cerrado ([lng, lat]). */
export function poligonoDePuntos(puntos: [number, number][]): Poligono | null {
	if (puntos.length < 3) return null;
	const anillo = puntos.map(([lat, lng]) => [lng, lat] as [number, number]);
	anillo.push(anillo[0] as [number, number]);
	return { type: "Polygon", coordinates: [anillo] };
}

/** Contorno exterior GeoJSON → puntos [lat, lng] de Leaflet, sin el punto de cierre. */
export function puntosDePoligono(
	poligono: Poligono | null,
): [number, number][] {
	const anillo = poligono?.coordinates[0] ?? [];
	return anillo.slice(0, -1).map(([lng, lat]) => [lat, lng]);
}
