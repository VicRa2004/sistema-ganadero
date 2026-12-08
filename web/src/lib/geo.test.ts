import { describe, expect, it } from "vitest";
import { hectareasDePoligono, poligonoDePuntos, puntosDePoligono } from "./geo";

describe("geo", () => {
	it("calcula ~1 ha para un cuadrado de 100 m y hace ida y vuelta con Leaflet", () => {
		const d = 100 / 111320;
		const puntos: [number, number][] = [
			[0, 0],
			[0, d],
			[d, d],
			[d, 0],
		];
		const poligono = poligonoDePuntos(puntos);
		expect(poligono).not.toBeNull();
		if (!poligono) return;
		expect(poligono.coordinates[0]).toHaveLength(5);
		expect(hectareasDePoligono(poligono)).toBeCloseTo(1, 1);
		expect(puntosDePoligono(poligono)).toEqual(puntos);
	});

	it("no forma polígono con menos de 3 puntos", () => {
		expect(
			poligonoDePuntos([
				[0, 0],
				[1, 1],
			]),
		).toBeNull();
	});
});
