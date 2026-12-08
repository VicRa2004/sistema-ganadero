import { beforeEach, describe, expect, it, mock } from "bun:test";
import { User } from "@/core/user/domain/User";
import { RestablecerPasswordUseCase } from "./RestablecerPasswordUseCase";
import { SolicitarRecuperacionUseCase } from "./SolicitarRecuperacionUseCase";
import { VerificarEmailUseCase } from "./VerificarEmailUseCase";

const tokens = {
	consumir: mock(async (): Promise<number | null> => 1),
	marcarVerificado: mock(async () => {}),
};
const enlaces = {
	hash: mock((t: string) => `h:${t}`),
	enviarRecuperacion: mock(async () => {}),
};
const userRepository = {
	findById: mock(),
	findByEmail: mock(),
	update: mock(),
};
const passwordHasher = { hash: mock(async () => "nuevo-hash") };
const refreshTokens = { revokeAllByUserId: mock(async () => {}) };
const loginAttempts = { reiniciar: mock(async () => {}) };
const ana = (activo = true) =>
	User.reconstitute("Ana", "ana@test.com", "hash", activo, 1, "USER");

beforeEach(() => {
	for (const m of [
		tokens.consumir,
		tokens.marcarVerificado,
		enlaces.enviarRecuperacion,
		userRepository.update,
		refreshTokens.revokeAllByUserId,
	])
		m.mockClear();
});

describe("VerificarEmailUseCase", () => {
	const useCase = new VerificarEmailUseCase(tokens as any, enlaces as any);

	it("marca verificado con un token válido (buscado por hash)", async () => {
		await useCase.run("abc");
		expect(tokens.consumir).toHaveBeenCalledWith("h:abc", "VERIFICACION");
		expect(tokens.marcarVerificado).toHaveBeenCalledWith(1, true);
	});

	it("rechaza un token inválido o usado", async () => {
		tokens.consumir.mockResolvedValueOnce(null);
		await expect(useCase.run("abc")).rejects.toMatchObject({ code: 400 });
		expect(tokens.marcarVerificado).not.toHaveBeenCalled();
	});
});

describe("SolicitarRecuperacionUseCase", () => {
	const useCase = new SolicitarRecuperacionUseCase(
		userRepository as any,
		enlaces as any,
	);

	it("envía el enlace solo a cuentas activas y no falla si el correo no existe", async () => {
		userRepository.findByEmail.mockResolvedValueOnce(null);
		await useCase.run("nadie@test.com");
		userRepository.findByEmail.mockResolvedValueOnce(ana(false));
		await useCase.run("ana@test.com");
		expect(enlaces.enviarRecuperacion).not.toHaveBeenCalled();

		userRepository.findByEmail.mockResolvedValueOnce(ana());
		await useCase.run("ana@test.com");
		expect(enlaces.enviarRecuperacion).toHaveBeenCalledTimes(1);
	});
});

describe("RestablecerPasswordUseCase", () => {
	const useCase = new RestablecerPasswordUseCase(
		userRepository as any,
		passwordHasher as any,
		tokens as any,
		enlaces as any,
		refreshTokens as any,
		loginAttempts as any,
	);

	it("cambia la contraseña, cierra sesiones y verifica el correo", async () => {
		userRepository.findById.mockResolvedValueOnce(ana());
		await useCase.run("abc", "Nueva-Clave-123");
		expect(tokens.consumir).toHaveBeenCalledWith("h:abc", "RECUPERACION");
		expect(userRepository.update.mock.calls[0]?.[0].getPasswordHash()).toBe(
			"nuevo-hash",
		);
		expect(refreshTokens.revokeAllByUserId).toHaveBeenCalledWith(1);
		expect(tokens.marcarVerificado).toHaveBeenCalledWith(1, true);
	});

	it("rechaza un token inválido sin tocar nada", async () => {
		tokens.consumir.mockResolvedValueOnce(null);
		await expect(useCase.run("abc", "x")).rejects.toMatchObject({ code: 400 });
		expect(userRepository.update).not.toHaveBeenCalled();
	});
});
