import { describe, expect, it } from "bun:test";
import { hectareasDePoligono } from "./Poligono";

describe("hectareasDePoligono", () => {
	it("calcula ~1 ha para un cuadrado de 100 m en el ecuador", () => {
		const d = 100 / 111320; // grados por 100 m en el ecuador
		const ha = hectareasDePoligono({
			type: "Polygon",
			coordinates: [
				[
					[0, 0],
					[d, 0],
					[d, d],
					[0, d],
					[0, 0],
				],
			],
		});
		expect(ha).toBeCloseTo(1, 1);
	});

	it("resta los huecos y no depende del sentido del anillo", () => {
		const d = 200 / 111320;
		const h = 100 / 111320;
		const ha = hectareasDePoligono({
			type: "Polygon",
			coordinates: [
				[
					[0, 0],
					[0, d],
					[d, d],
					[d, 0],
					[0, 0],
				],
				[
					[0, 0],
					[h, 0],
					[h, h],
					[0, h],
					[0, 0],
				],
			],
		});
		expect(ha).toBeCloseTo(3, 1);
	});
});
