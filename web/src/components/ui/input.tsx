import type * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
	allowDecimals?: boolean;
	allowNegative?: boolean;
};

export function Input({
	className,
	type,
	allowDecimals = true,
	allowNegative = false,
	onKeyDown,
	onPaste,
	onWheel,
	...props
}: InputProps) {
	const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
		// Teclas de control/navegación permitidas siempre
		const isControlKey =
			e.key === "Backspace" ||
			e.key === "Delete" ||
			e.key === "Tab" ||
			e.key === "Escape" ||
			e.key === "Enter" ||
			e.key === "ArrowLeft" ||
			e.key === "ArrowRight" ||
			e.key === "ArrowUp" ||
			e.key === "ArrowDown" ||
			e.key === "Home" ||
			e.key === "End" ||
			e.ctrlKey ||
			e.metaKey;

		if (type === "number") {
			if (!isControlKey) {
				const isDigit = /^\d$/.test(e.key);
				const isDecimalSeparator = e.key === "." && allowDecimals;
				const isNegativeSign = e.key === "-" && allowNegative;

				// Si la tecla no es un dígito, separador decimal válido o signo negativo válido -> bloquear
				if (!isDigit && !isDecimalSeparator && !isNegativeSign) {
					e.preventDefault();
					return;
				}

				// Evitar duplicar punto decimal
				if (isDecimalSeparator) {
					const val = e.currentTarget.value;
					if (val.includes(".")) {
						e.preventDefault();
						return;
					}
				}

				// Evitar signo negativo que no esté al inicio
				if (isNegativeSign) {
					const val = e.currentTarget.value;
					if (val.includes("-") || e.currentTarget.selectionStart !== 0) {
						e.preventDefault();
						return;
					}
				}
			}
		} else if (type === "tel") {
			if (!isControlKey) {
				const isPhoneChar = /^[\d+\-()\s]$/.test(e.key);
				if (!isPhoneChar) {
					e.preventDefault();
					return;
				}
			}
		}

		if (onKeyDown) {
			onKeyDown(e);
		}
	};

	const asignarValorControlado = (
		target: HTMLInputElement,
		nuevoValor: string,
	) => {
		const setter = Object.getOwnPropertyDescriptor(
			HTMLInputElement.prototype,
			"value",
		)?.set;
		if (setter) {
			setter.call(target, nuevoValor);
		} else {
			target.value = nuevoValor;
		}
		target.dispatchEvent(new Event("input", { bubbles: true }));
	};

	const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
		if (type === "number") {
			const pastedText = e.clipboardData.getData("text");
			const trimmed = pastedText.trim();
			// Si contiene coma y punto (ej. "1,234.56"), la coma es separador de miles; si solo hay coma, se trata como decimal
			const normalized =
				trimmed.includes(".") && trimmed.includes(",")
					? trimmed.replace(/,/g, "")
					: trimmed.replace(/,/g, ".");
			const esNegativo = allowNegative && normalized.startsWith("-");
			const sinSigno = normalized.replace(/-/g, "");
			let sanitized = allowDecimals
				? sinSigno.replace(/[^0-9.]/g, "")
				: sinSigno.replace(/[^0-9]/g, "");
			if (allowDecimals) {
				const parts = sanitized.split(".");
				if (parts.length > 2) {
					sanitized = `${parts[0]}.${parts.slice(1).join("")}`;
				}
			}
			if (esNegativo) {
				sanitized = `-${sanitized}`;
			}
			if (sanitized !== pastedText) {
				e.preventDefault();
				const target = e.currentTarget;
				const start = target.selectionStart ?? target.value.length;
				const end = target.selectionEnd ?? target.value.length;
				const val = target.value;
				const newVal = val.slice(0, start) + sanitized + val.slice(end);
				asignarValorControlado(target, newVal);
			}
		} else if (type === "tel") {
			const pastedText = e.clipboardData.getData("text");
			const sanitized = pastedText.replace(/[^\d+\-()\s]/g, "").trim();
			if (sanitized !== pastedText) {
				e.preventDefault();
				const target = e.currentTarget;
				const start = target.selectionStart ?? target.value.length;
				const end = target.selectionEnd ?? target.value.length;
				const val = target.value;
				const newVal = val.slice(0, start) + sanitized + val.slice(end);
				asignarValorControlado(target, newVal);
			}
		}
		if (onPaste) {
			onPaste(e);
		}
	};

	const handleWheel = (e: React.WheelEvent<HTMLInputElement>) => {
		if (type === "number") {
			e.currentTarget.blur();
		}
		if (onWheel) {
			onWheel(e);
		}
	};

	const defaultInputMode =
		props.inputMode ??
		(type === "number"
			? allowDecimals
				? "decimal"
				: "numeric"
			: type === "tel"
				? "tel"
				: undefined);

	return (
		<input
			type={type}
			inputMode={defaultInputMode}
			className={cn(
				"flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
				className,
			)}
			onKeyDown={handleKeyDown}
			onPaste={handlePaste}
			onWheel={handleWheel}
			{...props}
		/>
	);
}
