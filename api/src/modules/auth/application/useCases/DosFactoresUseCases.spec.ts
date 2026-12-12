import { beforeEach, describe, expect, it, mock } from "bun:test";
import { User } from "@/core/user/domain/User";
import {
	NodeSegundoFactorService,
	hotp,
	base32Decode,
} from "../../infrastructure/service/NodeSegundoFactorService";
import type { DesafioDosFactoresService } from "../services/DesafioDosFactoresService";
import { ActivarDosFactoresUseCase } from "./ActivarDosFactoresUseCase";
import { ConfigurarDosFactoresUseCase } from "./ConfigurarDosFactoresUseCase";
import { VerificarDosFactoresUseCase } from "./VerificarDosFactoresUseCase";
import { MAX_INTENTOS_LOGIN } from "./LoginUseCase";

const segundoFactor = new NodeSegundoFactorService();
const SECRETO = segundoFactor.generarSecreto();
const codigoActual = () =>
	hotp(base32Decode(SECRETO), Math.floor(Date.now() / 1000 / 30));
const codigoErroneo = () => (codigoActual() === "000000" ? "111111" : "000000");

const ana = User.reconstitute("Ana", "ana@test.com", "h", true, 1, "ADMIN");
const userRepository = {
	findById: mock(async (): Promise<User | null> => ana),
};
const dosFactores = {
	obtener: mock(),
	guardarSecretoPendiente: mock(async () => true),
	activar: mock(async () => true),
	registrarPaso: mock(async () => true),
	consumirCodigoRecuperacion: mock(async () => false),
	contarCodigosRestantes: mock(async () => 10),
};
const desafio = { leer: mock(() => 1), emitir: mock(() => "d") };
const loginAttempts = {
	obtenerBloqueo: mock(async (): Promise<Date | null> => null),
	registrarFallo: mock(async () => {}),
	reiniciar: mock(async () => {}),
};
const issueSession = {
	emitir: mock(async () => ({ accessToken: "a", refreshToken: "r" })),
};

const activo = () => ({
	secretoCifrado: segundoFactor.cifrar(SECRETO),
	activado: true,
	ultimoPaso: null,
});

beforeEach(() => {
	for (const m of [
		...Object.values(dosFactores),
		...Object.values(loginAttempts),
		issueSession.emitir,
		desafio.leer,
		userRepository.findById,
	]) {
		m.mockClear();
	}
	loginAttempts.obtenerBloqueo.mockResolvedValue(null);
	dosFactores.registrarPaso.mockResolvedValue(true);
	dosFactores.consumirCodigoRecuperacion.mockResolvedValue(false);
	dosFactores.guardarSecretoPendiente.mockResolvedValue(true);
	dosFactores.activar.mockResolvedValue(true);
	userRepository.findById.mockResolvedValue(ana);
});

describe("VerificarDosFactoresUseCase", () => {
	const useCase = () =>
		new VerificarDosFactoresUseCase(
			userRepository as any,
			dosFactores as any,
			segundoFactor,
			desafio as unknown as DesafioDosFactoresService,
			loginAttempts,
			issueSession as any,
		);

	it("con un TOTP válido registra el paso, reinicia el contador y emite sesión", async () => {
		dosFactores.obtener.mockResolvedValue(activo());
		const r = await useCase().run({
			tokenDesafio: "d",
			codigo: codigoActual(),
		});
		expect(r.accessToken).toBe("a");
		expect(desafio.leer).toHaveBeenCalledWith("d", "verificar");
		expect(dosFactores.registrarPaso).toHaveBeenCalled();
		expect(loginAttempts.reiniciar).toHaveBeenCalledWith(1);
	});

	it("un código erróneo cuenta como intento fallido del login", async () => {
		dosFactores.obtener.mockResolvedValue(activo());
		await expect(
			useCase().run({ tokenDesafio: "d", codigo: codigoErroneo() }),
		).rejects.toMatchObject({ code: 401 });
		expect(loginAttempts.registrarFallo).toHaveBeenCalledWith(
			1,
			MAX_INTENTOS_LOGIN,
			expect.any(Number),
		);
		expect(issueSession.emitir).not.toHaveBeenCalled();
	});

	it("rechaza reutilizar un código (otra petición ya registró ese paso)", async () => {
		dosFactores.obtener.mockResolvedValue(activo());
		dosFactores.registrarPaso.mockResolvedValue(false);
		await expect(
			useCase().run({ tokenDesafio: "d", codigo: codigoActual() }),
		).rejects.toMatchObject({ code: 401 });
		expect(issueSession.emitir).not.toHaveBeenCalled();
	});

	it("acepta un código de recuperación (se consume por su hash)", async () => {
		dosFactores.obtener.mockResolvedValue(activo());
		dosFactores.consumirCodigoRecuperacion.mockResolvedValue(true);
		await useCase().run({ tokenDesafio: "d", codigo: "abcde-fghjk" });
		expect(dosFactores.consumirCodigoRecuperacion).toHaveBeenCalledWith(
			1,
			segundoFactor.hashCodigoRecuperacion("ABCDEFGHJK"),
		);
		expect(issueSession.emitir).toHaveBeenCalled();
	});

	it("con la cuenta bloqueada rechaza incluso un código válido", async () => {
		dosFactores.obtener.mockResolvedValue(activo());
		loginAttempts.obtenerBloqueo.mockResolvedValue(
			new Date(Date.now() + 60_000),
		);
		await expect(
			useCase().run({ tokenDesafio: "d", codigo: codigoActual() }),
		).rejects.toMatchObject({ code: 401 });
		expect(dosFactores.registrarPaso).not.toHaveBeenCalled();
	});
});

describe("ConfigurarDosFactoresUseCase", () => {
	const useCase = () =>
		new ConfigurarDosFactoresUseCase(
			userRepository as any,
			dosFactores as any,
			segundoFactor,
			desafio as unknown as DesafioDosFactoresService,
		);

	it("guarda el secreto cifrado y devuelve la URI", async () => {
		const r = await useCase().run({ userId: 1 });
		expect(r.otpauthUri).toContain(`secret=${r.secreto}`);
		const [, cifrado] = dosFactores.guardarSecretoPendiente.mock
			.calls[0] as unknown as [number, string];
		expect(cifrado).not.toContain(r.secreto);
		expect(desafio.leer).not.toHaveBeenCalled();
	});

	it("no reemplaza un 2FA ya activo (ni con la contraseña ni con sesión)", async () => {
		dosFactores.guardarSecretoPendiente.mockResolvedValue(false);
		await expect(useCase().run({ tokenDesafio: "d" })).rejects.toMatchObject({
			code: 409,
		});
		expect(desafio.leer).toHaveBeenCalledWith("d", "configurar");
	});
});

describe("ActivarDosFactoresUseCase", () => {
	const useCase = () =>
		new ActivarDosFactoresUseCase(
			userRepository as any,
			dosFactores as any,
			segundoFactor,
			desafio as unknown as DesafioDosFactoresService,
			loginAttempts,
			issueSession as any,
		);
	const pendiente = () => ({ ...activo(), activado: false });

	it("activa con un código válido y guarda solo hashes de los códigos de recuperación", async () => {
		dosFactores.obtener.mockResolvedValue(pendiente());
		const r = await useCase().run({ userId: 1, codigo: codigoActual() });
		expect(r.codigosRecuperacion).toHaveLength(10);
		expect(r.sesion).toBeUndefined();
		const [, , hashes] = dosFactores.activar.mock.calls[0] as unknown as [
			number,
			number,
			string[],
		];
		expect(hashes).toEqual(
			r.codigosRecuperacion.map((c) => segundoFactor.hashCodigoRecuperacion(c)),
		);
	});

	it("durante el login (desafío) además inicia sesión", async () => {
		dosFactores.obtener.mockResolvedValue(pendiente());
		const r = await useCase().run({
			tokenDesafio: "d",
			codigo: codigoActual(),
		});
		expect(desafio.leer).toHaveBeenCalledWith("d", "configurar");
		expect(r.sesion?.accessToken).toBe("a");
	});

	it("rechaza un código erróneo y un 2FA ya activo", async () => {
		dosFactores.obtener.mockResolvedValue(pendiente());
		await expect(
			useCase().run({ userId: 1, codigo: codigoErroneo() }),
		).rejects.toMatchObject({ code: 400 });

		dosFactores.obtener.mockResolvedValue(activo());
		await expect(
			useCase().run({ userId: 1, codigo: codigoActual() }),
		).rejects.toMatchObject({ code: 409 });
		expect(dosFactores.activar).not.toHaveBeenCalled();
	});
});
