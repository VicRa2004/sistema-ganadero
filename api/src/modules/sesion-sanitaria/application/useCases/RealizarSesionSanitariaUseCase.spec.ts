import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { Actor } from "@/core/shared/domain/Actor";
import { ValidationError } from "@/core/shared/domain/error/ValidationError";
import { RealizarSesionSanitariaUseCase } from "./RealizarSesionSanitariaUseCase";

const actor: Actor = { id: 1, role: "USER", organizacionId: 101 };

describe("RealizarSesionSanitariaUseCase", () => {
	const sesionRepository = {
		marcarRealizadaSiProgramada: mock(),
		save: mock(),
	};
	const insumoRepository = {
		descontarStock: mock(),
		findById: mock(),
	};
	const transactionRunner = {
		run: mock(async <T>(fn: () => Promise<T>) => fn()),
	};
	const accessService = {
		obtenerSesion: mock(),
		obtenerInsumo: mock(),
	};
	const mapper = { toDto: mock((s: unknown) => s) };

	const crearSesion = () => ({
		getId: () => 42,
		getInsumoId: () => 3,
		getDescripcion: () => "Vacunación anual",
		getAplicaciones: () => [
			{ getGanadoId: () => 10, getDosisAplicada: () => 5 },
		],
		calcularTotalDosisConsumida: () => 5,
		marcarRealizada: mock(),
	});

	const crearInsumo = (stock: number) => ({
		getId: () => 3,
		getStock: () => stock,
		getNombre: () => "Ivermectina",
		getUnidadMedida: () => "ml",
		getPrecioUnitario: () => 10,
		esBajoStock: () => false,
	});

	const useCase = new RealizarSesionSanitariaUseCase(
		sesionRepository as never,
		insumoRepository as never,
		transactionRunner as never,
		accessService as never,
		mapper as never,
	);

	beforeEach(() => {
		sesionRepository.marcarRealizadaSiProgramada.mockReset();
		sesionRepository.save.mockReset();
		insumoRepository.descontarStock.mockReset();
		insumoRepository.findById.mockReset();
		accessService.obtenerSesion.mockResolvedValue(crearSesion());
		accessService.obtenerInsumo.mockResolvedValue(crearInsumo(100));
	});

	it("rechaza la transición y no descuenta stock si otro proceso ya realizó la sesión", async () => {
		sesionRepository.marcarRealizadaSiProgramada.mockResolvedValue(false);

		await expect(useCase.run(42, actor)).rejects.toThrow(ValidationError);
		expect(insumoRepository.descontarStock).not.toHaveBeenCalled();
	});

	it("descuenta stock una sola vez cuando la transición atómica tiene éxito", async () => {
		sesionRepository.marcarRealizadaSiProgramada.mockResolvedValue(true);
		insumoRepository.descontarStock.mockResolvedValue(crearInsumo(95));

		await useCase.run(42, actor);

		expect(sesionRepository.marcarRealizadaSiProgramada).toHaveBeenCalledWith(
			42,
		);
		expect(insumoRepository.descontarStock).toHaveBeenCalledWith(3, 5);
		expect(sesionRepository.save).not.toHaveBeenCalled();
	});
});
