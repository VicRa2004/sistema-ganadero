import type { AxiosInstance } from "axios";
import { AxiosError, AxiosHeaders } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/modules/auth/store/authStore";
import { encolar, esEncolable, sincronizarCola } from "./colaOffline";

vi.mock("sonner", () => ({
	toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

const pesaje = {
	method: "post",
	url: "/ganado/5/pesajes",
	data: '{"peso":300}',
};

function errorHttp(status?: number) {
	const e = new AxiosError("x");
	if (status)
		e.response = {
			status,
			data: {},
			statusText: "",
			headers: {},
			config: { headers: new AxiosHeaders() },
		};
	return e;
}

describe("colaOffline", () => {
	beforeEach(() => {
		localStorage.clear();
		useAuthStore.setState({
			accessToken: "t",
			user: { id: 1 } as never,
		});
	});

	it("solo encola escrituras de campo en JSON", () => {
		expect(esEncolable(pesaje)).toBe(true);
		expect(esEncolable({ ...pesaje, url: "/ganado/5/fotos" })).toBe(false);
		expect(esEncolable({ ...pesaje, data: new FormData() })).toBe(false);
		expect(encolar({ ...pesaje, _sinCola: true })).toBe(false);
	});

	it("envía lo pendiente, descarta lo rechazado y conserva lo que sigue sin red", async () => {
		encolar(pesaje);
		encolar({ ...pesaje, url: "/ganado/6/traslados" });
		encolar({ ...pesaje, url: "/tratamientos-medicos" });
		const request = vi
			.fn()
			.mockResolvedValueOnce({})
			.mockRejectedValueOnce(errorHttp(400))
			.mockRejectedValueOnce(errorHttp());
		await sincronizarCola({ request } as unknown as AxiosInstance);
		expect(request).toHaveBeenCalledTimes(3);
		expect(request.mock.calls[0]?.[0]).toMatchObject({
			url: "/ganado/5/pesajes",
			data: { peso: 300 },
		});
		expect(
			JSON.parse(localStorage.getItem("cola-offline") ?? "[]"),
		).toHaveLength(1);
	});
});
