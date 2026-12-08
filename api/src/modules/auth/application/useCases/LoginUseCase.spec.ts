import { beforeEach, describe, expect, it, mock } from "bun:test";
import { User } from "@/core/user/domain/User";
import { BcryptPasswordHasherService } from "@/core/user/infrastructure/service/BcryptPasswordHasherService";
import { IssueSessionService } from "../services/IssueSessionService";
import { LoginUseCase, MAX_INTENTOS_LOGIN } from "./LoginUseCase";

const userRepository = { findByEmail: mock() };
const passwordHasher = { compare: mock() };
const tokenService = {
	generateToken: mock(() => "access"),
	generateRefreshToken: mock(() => "refresh"),
	hashRefreshToken: mock(() => "hash"),
};
const refreshTokenRepo = { create: mock(async () => {}) };
const loginAttempts = {
	obtenerBloqueo: mock(async (): Promise<Date | null> => null),
	registrarFallo: mock(async () => {}),
	reiniciar: mock(async () => {}),
};
const tokens = { estaVerificado: mock(async () => true) };
const issueSession = new IssueSessionService(
	tokenService as any,
	refreshTokenRepo as any,
);

const usuario = (isActive: boolean) =>
	User.reconstitute("Ana", "ana@test.com", "hash", isActive, 1, "USER");

describe("LoginUseCase", () => {
	let useCase: LoginUseCase;

	beforeEach(() => {
		userRepository.findByEmail.mockReset();
		passwordHasher.compare.mockReset();
		refreshTokenRepo.create.mockClear();
		loginAttempts.obtenerBloqueo.mockReset();
		loginAttempts.obtenerBloqueo.mockResolvedValue(null);
		loginAttempts.registrarFallo.mockClear();
		loginAttempts.reiniciar.mockClear();
		useCase = new LoginUseCase(
			userRepository as any,
			passwordHasher as any,
			issueSession,
			loginAttempts,
			tokens as any,
		);
	});

	it("emite tokens con credenciales válidas", async () => {
		userRepository.findByEmail.mockResolvedValue(usuario(true));
		passwordHasher.compare.mockResolvedValue(true);

		const result = await useCase.run({ email: "ana@test.com", password: "x" });

		expect(result.accessToken).toBe("access");
		expect(refreshTokenRepo.create).toHaveBeenCalled();
	});

	it("rechaza a un usuario desactivado aunque la contraseña sea correcta", async () => {
		userRepository.findByEmail.mockResolvedValue(usuario(false));
		passwordHasher.compare.mockResolvedValue(true);

		await expect(
			useCase.run({ email: "ana@test.com", password: "x" }),
		).rejects.toMatchObject({ code: 401, message: "Credenciales inválidas" });
		expect(refreshTokenRepo.create).not.toHaveBeenCalled();
	});

	it("rechaza contraseña incorrecta y usuario inexistente con el mismo error", async () => {
		userRepository.findByEmail.mockResolvedValue(usuario(true));
		passwordHasher.compare.mockResolvedValue(false);
		await expect(
			useCase.run({ email: "ana@test.com", password: "mal" }),
		).rejects.toMatchObject({ code: 401, message: "Credenciales inválidas" });

		userRepository.findByEmail.mockResolvedValue(null);
		await expect(
			useCase.run({ email: "nadie@test.com", password: "x" }),
		).rejects.toMatchObject({ code: 401, message: "Credenciales inválidas" });
	});

	it("compara contra un hash ficticio cuando el usuario no existe, aunque la comparación 'acierte'", async () => {
		userRepository.findByEmail.mockResolvedValue(null);
		passwordHasher.compare.mockResolvedValue(true);

		await expect(
			useCase.run({ email: "nadie@test.com", password: "x" }),
		).rejects.toMatchObject({ code: 401 });

		expect(passwordHasher.compare).toHaveBeenCalledTimes(1);
		const hashUsado = passwordHasher.compare.mock.calls[0]?.[1] as string;
		expect(hashUsado).toStartWith("$2b$10$");
		expect(refreshTokenRepo.create).not.toHaveBeenCalled();
	});

	it("con el hasher real, un usuario inexistente tarda lo mismo que uno con contraseña errónea", async () => {
		const real = new LoginUseCase(
			userRepository as any,
			new BcryptPasswordHasherService(),
			issueSession,
			loginAttempts,
		);
		const hashReal = await new BcryptPasswordHasherService().hash("otra");
		const medir = async (user: User | null) => {
			userRepository.findByEmail.mockResolvedValue(user);
			const inicio = performance.now();
			await expect(
				real.run({ email: "x@test.com", password: "incorrecta" }),
			).rejects.toMatchObject({ code: 401 });
			return performance.now() - inicio;
		};

		const sinUsuario = await medir(null);
		const conUsuario = await medir(
			User.reconstitute("Ana", "x@test.com", hashReal, true, 1, "USER"),
		);

		// bcrypt con costo 10 tarda decenas de ms; sin hash ficticio sería casi instantáneo
		expect(sinUsuario).toBeGreaterThan(20);
		expect(sinUsuario / conUsuario).toBeGreaterThan(0.4);
		expect(sinUsuario / conUsuario).toBeLessThan(2.5);
	});

	it("cuenta el fallo de un usuario existente y reinicia el contador al acertar", async () => {
		userRepository.findByEmail.mockResolvedValue(usuario(true));
		passwordHasher.compare.mockResolvedValue(false);
		await expect(
			useCase.run({ email: "ana@test.com", password: "mal" }),
		).rejects.toMatchObject({ code: 401 });
		expect(loginAttempts.registrarFallo).toHaveBeenCalledWith(
			1,
			MAX_INTENTOS_LOGIN,
			expect.any(Number),
		);

		passwordHasher.compare.mockResolvedValue(true);
		await useCase.run({ email: "ana@test.com", password: "x" });
		expect(loginAttempts.reiniciar).toHaveBeenCalledWith(1);
	});

	it("no cuenta fallos de correos inexistentes", async () => {
		userRepository.findByEmail.mockResolvedValue(null);
		passwordHasher.compare.mockResolvedValue(false);
		await expect(
			useCase.run({ email: "nadie@test.com", password: "x" }),
		).rejects.toMatchObject({ code: 401 });
		expect(loginAttempts.registrarFallo).not.toHaveBeenCalled();
	});

	it("rechaza una cuenta bloqueada aunque la contraseña sea correcta, con el mismo error", async () => {
		userRepository.findByEmail.mockResolvedValue(usuario(true));
		passwordHasher.compare.mockResolvedValue(true);
		loginAttempts.obtenerBloqueo.mockResolvedValue(
			new Date(Date.now() + 60_000),
		);

		await expect(
			useCase.run({ email: "ana@test.com", password: "x" }),
		).rejects.toMatchObject({ code: 401, message: "Credenciales inválidas" });
		expect(refreshTokenRepo.create).not.toHaveBeenCalled();
		expect(loginAttempts.reiniciar).not.toHaveBeenCalled();
		expect(loginAttempts.registrarFallo).not.toHaveBeenCalled();
	});

	it("rechaza con 403 un correo sin verificar solo tras validar la contraseña", async () => {
		userRepository.findByEmail.mockResolvedValue(usuario(true));
		passwordHasher.compare.mockResolvedValue(true);
		tokens.estaVerificado.mockResolvedValueOnce(false);

		await expect(
			useCase.run({ email: "ana@test.com", password: "x" }),
		).rejects.toMatchObject({ code: 403 });
		expect(refreshTokenRepo.create).not.toHaveBeenCalled();
	});
});
