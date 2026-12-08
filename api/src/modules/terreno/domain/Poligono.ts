/** Polígono GeoJSON: anillos de puntos [lng, lat]; el primero es el contorno exterior. */
export interface Poligono {
	type: "Polygon";
	coordinates: [number, number][][];
}

const RADIO_TIERRA_M = 6378137;
const rad = (g: number) => (g * Math.PI) / 180;

/** Área de un anillo en m² sobre la esfera (misma fórmula que turf/Leaflet). */
function areaAnillo(anillo: [number, number][]): number {
	let total = 0;
	for (let i = 1; i < anillo.length; i++) {
		const [lng1, lat1] = anillo[i - 1] as [number, number];
		const [lng2, lat2] = anillo[i] as [number, number];
		total += rad(lng2 - lng1) * (2 + Math.sin(rad(lat1)) + Math.sin(rad(lat2)));
	}
	return Math.abs((total * RADIO_TIERRA_M * RADIO_TIERRA_M) / 2);
}

/** Hectáreas del polígono (contorno menos huecos), redondeadas a 2 decimales. */
export function hectareasDePoligono(poligono: Poligono): number {
	const [exterior, ...huecos] = poligono.coordinates;
	const m2 =
		areaAnillo(exterior ?? []) - huecos.reduce((s, h) => s + areaAnillo(h), 0);
	return Math.round((m2 / 10000) * 100) / 100;
}
