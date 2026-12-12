import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PasoDosFactores } from "./PasoDosFactores";

const verificar = vi.fn();
const configurar = vi.fn();

vi.mock("@/modules/auth/hooks/useDosFactores", () => ({
	useVerificarDosFactores: () => ({ mutate: verificar, isPending: false }),
	useEntrarTrasActivar: () => ({ mutate: vi.fn(), isPending: false }),
	useConfigurarDosFactores: () => ({
		mutate: configurar,
		isPending: false,
		data: undefined,
	}),
	useActivarDosFactores: () => ({ mutate: vi.fn(), isPending: false }),
}));

describe("PasoDosFactores", () => {
	beforeEach(() => {
		verificar.mockReset();
		configurar.mockReset();
	});

	it("envía el código con el token del desafío", () => {
		render(
			<PasoDosFactores
				desafio={{ requiere2fa: "verificar", tokenDesafio: "tok" }}
				onCancelar={vi.fn()}
			/>,
		);
		fireEvent.change(screen.getByLabelText("Código de verificación"), {
			target: { value: " 123456 " },
		});
		fireEvent.click(screen.getByRole("button", { name: "Verificar" }));
		expect(verificar).toHaveBeenCalledWith({
			tokenDesafio: "tok",
			codigo: "123456",
		});
	});

	it("a un ADMIN sin 2FA le pide activarlo usando el desafío", () => {
		render(
			<PasoDosFactores
				desafio={{ requiere2fa: "configurar", tokenDesafio: "tok" }}
				onCancelar={vi.fn()}
			/>,
		);
		expect(
			screen.getByText(/obligatoria para las cuentas de administrador/),
		).toBeTruthy();
		fireEvent.click(screen.getByRole("button", { name: /Generar código QR/ }));
		expect(configurar).toHaveBeenCalledWith("tok");
	});
});
