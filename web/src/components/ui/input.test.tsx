import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { Input } from "./input";

function ControlledInput({
	type,
	allowDecimals,
	allowNegative,
}: {
	type: "number" | "tel";
	allowDecimals?: boolean;
	allowNegative?: boolean;
}) {
	const [value, setValue] = useState("");
	return (
		<Input
			aria-label="campo"
			type={type}
			allowDecimals={allowDecimals}
			allowNegative={allowNegative}
			value={value}
			onChange={(e) => setValue(e.target.value)}
		/>
	);
}

describe("Input · sanitización al pegar en inputs controlados", () => {
	it("sanitiza texto pegado en type=number respetando decimales", () => {
		render(<ControlledInput type="number" allowDecimals={true} />);
		const input = screen.getByLabelText("campo") as HTMLInputElement;

		fireEvent.paste(input, {
			clipboardData: { getData: () => "MXN 1,234.56 kg" },
		});

		expect(input.value).toBe("1234.56");
	});

	it("permite signo negativo solo al inicio cuando allowNegative es true", () => {
		render(
			<ControlledInput
				type="number"
				allowDecimals={false}
				allowNegative={true}
			/>,
		);
		const input = screen.getByLabelText("campo") as HTMLInputElement;

		fireEvent.paste(input, {
			clipboardData: { getData: () => "-45-2.9" },
		});

		expect(input.value).toBe("-4529");
	});

	it("sanitiza texto pegado en type=tel manteniendo símbolos telefónicos", () => {
		render(<ControlledInput type="tel" />);
		const input = screen.getByLabelText("campo") as HTMLInputElement;

		fireEvent.paste(input, {
			clipboardData: { getData: () => "Tel: +52 (81) 1234-5678 ext" },
		});

		expect(input.value).toBe("+52 (81) 1234-5678");
	});
});
