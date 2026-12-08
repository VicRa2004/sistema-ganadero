import { describe, expect, it } from "vitest";
import { idDeCodigoQr, urlFichaGanado } from "./etiquetasQr";

describe("etiquetasQr", () => {
	it("lee el id de la URL de ficha que se imprime en la etiqueta", () => {
		expect(idDeCodigoQr(urlFichaGanado(42))).toBe(42);
		expect(idDeCodigoQr("https://otro.dominio/dashboard/ganado/7/")).toBe(7);
	});

	it("trata cualquier otro texto como arete", () => {
		expect(idDeCodigoQr("982000123456789")).toBeNull();
		expect(idDeCodigoQr("https://x/dashboard/ganado/abc")).toBeNull();
	});
});
