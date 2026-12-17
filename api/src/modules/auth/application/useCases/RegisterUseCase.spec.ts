import { beforeEach, describe, expect, it, mock } from "bun:test";
import { User } from "@/core/user/domain/User";
import { RegisterUseCase } from "./RegisterUseCase";

const userRepository = { findByEmail: mock(), create: mock() };
const organizaciones = {
	buscarInvitacionVigente: mock(),
	consumirInvitacion: mock(),
	agregarMiembro: mock(async () => {}),
};

const dto = { token: "tok", name: "Ana", password: "secreto123" };
const ana = () =>
	User.reconstitute("Ana", "ana@test.com", "hash", true, 1, "USER");
const invitacion = {
	id: 5,
	organizacionId: 70,
	email: "ana@test.com",
	rol: "ADMIN",
};

describe("RegisterUseCase", () => {
	const useCase = new RegisterUseCase(
		userRepository as any,
		{ hash: async () => "hash" } as any,
		{ hash: (t: string) => `h:${t}` } as any,
		organizaciones as any,
		{ run: (fn: () => Promise<unknown>) => fn() } as any,
	);

	beforeEach(() => {
		userRepository.findByEmail.mockReset().mockResolvedValue(null);
		userRepository.create.mockReset().mockResolvedValue(ana());
		organizaciones.buscarInvitacionVigente
			.mockReset()
			.mockResolvedValue(invitacion);
		organizaciones.consumirInvitacion.mockReset().mockResolvedValue(true);
		organizaciones.agregarMiembro.mockClear();
	});

	it("crea la cuenta con el correo invitado y la une al rancho con su rol", async () => {
		await useCase.run(dto);

		expect(organizaciones.buscarInvitacionVigente).toHaveBeenCalledWith(
			"h:tok",
		);
		const creado: User = userRepository.create.mock.calls[0]?.[0];
		expect(creado.getEmail()).toBe("ana@test.com");
		expect(creado.getRole()).toBe("USER");
		expect(organizaciones.agregarMiembro).toHaveBeenCalledWith(70, 1, "ADMIN");
	});

	it("sin invitación vigente no crea nada", async () => {
		organizaciones.buscarInvitacionVigente.mockResolvedValue(null);
		await expect(useCase.run(dto)).rejects.toMatchObject({ code: 400 });
		expect(userRepository.create).not.toHaveBeenCalled();
	});

	it("no crea la cuenta si otra petición usó antes la invitación", async () => {
		organizaciones.consumirInvitacion.mockResolvedValue(false);
		await expect(useCase.run(dto)).rejects.toMatchObject({ code: 400 });
		expect(userRepository.create).not.toHaveBeenCalled();
	});

	it("409 si el correo ya tiene cuenta, sin gastar la invitación", async () => {
		userRepository.findByEmail.mockResolvedValue(ana());
		await expect(useCase.run(dto)).rejects.toMatchObject({ code: 409 });
		expect(organizaciones.consumirInvitacion).not.toHaveBeenCalled();
	});
});
