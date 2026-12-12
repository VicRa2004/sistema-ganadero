import { describe, expect, it, mock } from "bun:test";
import { ListarSesionesUseCase } from "./ListarSesionesUseCase";
import { RevocarSesionUseCase } from "./RevocarSesionUseCase";

const fecha = new Date("2026-12-01T00:00:00Z");
const sesion = (id: number, tokenHash: string) => ({
	id,
	tokenHash,
	iniciadaEn: fecha,
	ultimoUso: fecha,
	expiresAt: fecha,
	userAgent: "Firefox",
	ip: "1.2.3.4",
});

describe("Sesiones activas", () => {
	it("lista las sesiones propias, marca la actual y no expone el hash", async () => {
		const repo = {
			listarActivas: mock(async () => [
				sesion(1, "hash(a)"),
				sesion(2, "hash(b)"),
			]),
		};
		const tokens = { hashRefreshToken: (t: string) => `hash(${t})` };
		const r = await new ListarSesionesUseCase(repo as any, tokens as any).run(
			9,
			"b",
		);
		expect(repo.listarActivas).toHaveBeenCalledWith(9);
		expect(r.map((s) => s.actual)).toEqual([false, true]);
		expect(JSON.stringify(r)).not.toContain("hash(");
	});

	it("solo revoca sesiones propias y activas", async () => {
		const repo = { revocarDeUsuario: mock(async () => false) };
		const useCase = new RevocarSesionUseCase(repo as any);
		await expect(useCase.run(9, 5)).rejects.toMatchObject({ code: 404 });
		expect(repo.revocarDeUsuario).toHaveBeenCalledWith(5, 9);

		repo.revocarDeUsuario.mockResolvedValue(true);
		await expect(useCase.run(9, 5)).resolves.toBeUndefined();
	});
});
