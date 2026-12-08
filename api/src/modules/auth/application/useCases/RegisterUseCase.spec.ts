import { beforeEach, describe, expect, it, mock } from "bun:test";
import { User } from "@/core/user/domain/User";
import { RegisterUseCase } from "./RegisterUseCase";

const userRepository = { findByEmail: mock(), create: mock() };
const passwordHasher = { hash: mock(async () => "hash") };
const tokens = {
	estaVerificado: mock(async () => true),
	marcarVerificado: mock(async () => {}),
};
const enlaces = {
	enviarVerificacion: mock(async () => {}),
	enviarAvisoCuentaExistente: mock(async () => {}),
};

const dto = { name: "Ana", email: "ana@test.com", password: "secreto123" };
const ana = () =>
	User.reconstitute("Ana", "ana@test.com", "hash", true, 1, "USER");

describe("RegisterUseCase", () => {
	let useCase: RegisterUseCase;

	beforeEach(() => {
		for (const m of [
			userRepository.findByEmail,
			userRepository.create,
			tokens.marcarVerificado,
			enlaces.enviarVerificacion,
			enlaces.enviarAvisoCuentaExistente,
			passwordHasher.hash,
		])
			m.mockClear();
		useCase = new RegisterUseCase(
			userRepository as any,
			passwordHasher as any,
			tokens as any,
			enlaces as any,
		);
	});

	it("crea la cuenta sin verificar y envía el enlace", async () => {
		userRepository.findByEmail.mockResolvedValue(null);
		userRepository.create.mockResolvedValue(ana());

		await useCase.run(dto);

		expect(tokens.marcarVerificado).toHaveBeenCalledWith(1, false);
		expect(enlaces.enviarVerificacion).toHaveBeenCalledTimes(1);
	});

	it("con un correo verificado no falla ni crea nada: avisa al dueño", async () => {
		userRepository.findByEmail.mockResolvedValue(ana());

		await useCase.run(dto);

		expect(userRepository.create).not.toHaveBeenCalled();
		expect(enlaces.enviarAvisoCuentaExistente).toHaveBeenCalledTimes(1);
		// Mismo trabajo de bcrypt que un registro nuevo
		expect(passwordHasher.hash).toHaveBeenCalledTimes(1);
	});

	it("con un correo sin verificar reenvía la verificación", async () => {
		userRepository.findByEmail.mockResolvedValue(ana());
		tokens.estaVerificado.mockResolvedValueOnce(false);

		await useCase.run(dto);

		expect(userRepository.create).not.toHaveBeenCalled();
		expect(enlaces.enviarVerificacion).toHaveBeenCalledTimes(1);
	});
});
