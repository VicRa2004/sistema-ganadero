import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Vista inicial si no hay polígonos ni ubicación: México
const VISTA_INICIAL: L.LatLngExpression = [23.6, -102.5];

/** Mapa con capa satelital (útil para trazar potreros) y callejero como alternativa. */
export function crearMapa(el: HTMLElement): L.Map {
	const mapa = L.map(el).setView(VISTA_INICIAL, 5);
	const satelite = L.tileLayer(
		"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
		{ maxZoom: 19, attribution: "Imágenes &copy; Esri" },
	).addTo(mapa);
	const calles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
		maxZoom: 19,
		attribution: "&copy; OpenStreetMap",
	});
	L.control.layers({ Satélite: satelite, Calles: calles }).addTo(mapa);
	return mapa;
}
