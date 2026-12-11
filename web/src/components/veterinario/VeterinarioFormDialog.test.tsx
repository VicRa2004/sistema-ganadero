import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { VeterinarioDto } from "@/modules/veterinario/types";
import { VeterinarioFormDialog } from "./VeterinarioFormDialog";

vi.mock("@/modules/veterinario/hooks/useRegistrarVeterinario", () => ({
	useRegistrarVeterinario: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("@/modules/veterinario/hooks/useActualizarVeterinario", () => ({
	useActualizarVeterinario: () => ({ mutate: vi.fn(), isPending: false }),
}));

const vetA: VeterinarioDto = {
	id: 1,
	nombre: "Dr. Roberto Garza",
	telefono: "+52 81 1111 2222",
	cedulaProfesional: "CED-100",
	especialidad: "Bovinos",
};

const vetB: VeterinarioDto = {
	id: 2,
	nombre: "Dra. Elena Ruiz",
	telefono: "+52 81 3333 4444",
	cedulaProfesional: "CED-200",
	especialidad: "Reproducción",
};

describe("VeterinarioFormDialog · sincronización al editar", () => {
	it("actualiza los campos del formulario cuando cambia el veterinario a editar", () => {
		const { rerender } = render(
			<VeterinarioFormDialog open={false} onOpenChange={vi.fn()} />,
		);

		rerender(
			<VeterinarioFormDialog
				open={true}
				onOpenChange={vi.fn()}
				veterinario={vetA}
			/>,
		);

		expect(screen.getByLabelText("Nombre *")).toHaveValue("Dr. Roberto Garza");
		expect(screen.getByLabelText("Cédula Profesional *")).toHaveValue(
			"CED-100",
		);

		rerender(
			<VeterinarioFormDialog
				open={true}
				onOpenChange={vi.fn()}
				veterinario={vetB}
			/>,
		);

		expect(screen.getByLabelText("Nombre *")).toHaveValue("Dra. Elena Ruiz");
		expect(screen.getByLabelText("Cédula Profesional *")).toHaveValue(
			"CED-200",
		);
	});
});
