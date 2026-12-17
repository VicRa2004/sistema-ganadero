import { beforeEach, describe, expect, it, mock } from "bun:test";
import { Terreno } from "../../domain/Terreno";
import { TerrenoMapper } from "../mappers/TerrenoMapper";
import { EliminarTerrenoUseCase } from "./EliminarTerrenoUseCase";
import { ObtenerCapacidadTerrenoUseCase } from "./ObtenerCapacidadTerrenoUseCase";
import { RegistrarTerrenoUseCase } from "./RegistrarTerrenoUseCase";

const terrenoRepository = {
	findById: mock(),
	save: mock(),
	delete: mock(async () => {}),
	countGanadoByRanchoId: mock(),
};
const imageStorage = { upload: mock() };

// Terreno 5, rancho 101, capacidad 10
const terreno = () =>
	Terreno.reconstitute(5, "Potrero", "Norte", 20, 10, null, 1, 101);

beforeEach(() => {
	terrenoRepository.findById.mockReset();
	terrenoRepository.save.mockReset();
	terrenoRepository.delete.mockClear();
	terrenoRepository.countGanadoByRanchoId.mockReset();
});

describe("ObtenerCapacidadTerrenoUseCase", () => {
	const useCase = new ObtenerCapacidadTerrenoUseCase(terrenoRepository as any);

	it("calcula el espacio disponible", async () => {
		terrenoRepository.findById.mockResolvedValue(terreno());
		terrenoRepository.countGanadoByRanchoId.mockResolvedValue(4);

		expect(
			await useCase.run(5, { id: 1, role: "USER", organizacionId: 101 }),
		).toMatchObject({
			capacidadMaxima: 10,
			cabezasGanadoActuales: 4,
			espacioDisponible: 6,
		});
	});

	it("niega el acceso desde otro rancho, también al ADMIN de la plataforma", async () => {
		terrenoRepository.findById.mockResolvedValue(terreno());
		terrenoRepository.countGanadoByRanchoId.mockResolvedValue(0);

		await expect(
			useCase.run(5, { id: 2, role: "USER", organizacionId: 102 }),
		).rejects.toMatchObject({
			code: 403,
		});
		await expect(
			useCase.run(5, { id: 2, role: "ADMIN", organizacionId: 102 }),
		).rejects.toMatchObject({ code: 403 });
	});

	it("404 si el terreno no existe", async () => {
		terrenoRepository.findById.mockResolvedValue(null);
		await expect(
			useCase.run(5, { id: 1, role: "USER", organizacionId: 101 }),
		).rejects.toMatchObject({
			code: 404,
		});
	});
});

describe("EliminarTerrenoUseCase", () => {
	const useCase = new EliminarTerrenoUseCase(terrenoRepository as any);

	it("elimina el terreno propio", async () => {
		terrenoRepository.findById.mockResolvedValue(terreno());
		await useCase.run(5, { id: 1, role: "USER", organizacionId: 101 });
		expect(terrenoRepository.delete).toHaveBeenCalledWith(5);
	});

	it("no elimina un terreno ajeno", async () => {
		terrenoRepository.findById.mockResolvedValue(terreno());
		await expect(
			useCase.run(5, { id: 2, role: "USER", organizacionId: 102 }),
		).rejects.toMatchObject({
			code: 403,
		});
		expect(terrenoRepository.delete).not.toHaveBeenCalled();
	});
});

describe("RegistrarTerrenoUseCase", () => {
	const useCase = new RegistrarTerrenoUseCase(
		terrenoRepository as any,
		new TerrenoMapper(),
		imageStorage as any,
	);
	const dto = {
		nombre: "Potrero",
		ubicacion: "Norte",
		extensionHectareas: 20,
		capacidadMaxima: 10,
	};
	const actor = { id: 1, role: "USER", organizacionId: 101 };

	it("registra el terreno", async () => {
		terrenoRepository.save.mockResolvedValue(terreno());
		const result = await useCase.run(dto as any, actor);
		expect(result.nombre).toBe("Potrero");
	});

	it("rechaza una capacidad inválida sin guardar", async () => {
		await expect(
			useCase.run({ ...dto, capacidadMaxima: 0 } as any, actor),
		).rejects.toBeDefined();
		expect(terrenoRepository.save).not.toHaveBeenCalled();
	});
});
