import type { AxiosInstance } from "axios";
import { AxiosError, AxiosHeaders } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/modules/auth/store/authStore";
import {
	descartarPendiente,
	encolar,
	esEncolable,
	esRespuestaEncolada,
	obtenerPendientesSnapshot,
	RESPUESTA_ENCOLADA,
	sincronizarCola,
} from "./colaOffline";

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
			organizacionId: 10,
		});
	});

	it("solo encola escrituras de campo en JSON", () => {
		expect(esEncolable(pesaje)).toBe(true);
		expect(esEncolable({ ...pesaje, url: "/ganado/5/fotos" })).toBe(false);
		expect(esEncolable({ ...pesaje, data: new FormData() })).toBe(false);
		expect(encolar({ ...pesaje, _sinCola: true })).toBe(false);
	});

	it("envía lo pendiente, descarta 4xx definitivos y conserva errores de red o 5xx/429", async () => {
		encolar(pesaje);
		encolar({ ...pesaje, url: "/ganado/6/traslados" });
		encolar({ ...pesaje, url: "/tratamientos-medicos" });
		encolar({ ...pesaje, url: "/tratamientos-medicos/aplicacion" });
		const request = vi
			.fn()
			.mockResolvedValueOnce({})
			.mockRejectedValueOnce(errorHttp(400))
			.mockRejectedValueOnce(errorHttp(503));
		await sincronizarCola({ request } as unknown as AxiosInstance);
		expect(request).toHaveBeenCalledTimes(3);
		expect(request.mock.calls[0]?.[0]).toMatchObject({
			url: "/ganado/5/pesajes",
			data: { peso: 300 },
		});
		const pendientes = obtenerPendientesSnapshot();
		expect(pendientes).toHaveLength(2);
		expect(pendientes.map((p) => p.url)).toEqual([
			"/tratamientos-medicos",
			"/tratamientos-medicos/aplicacion",
		]);

		// Un 429 (rate limit) también debe conservar la cola sin descartarla
		const retryRequest = vi.fn().mockRejectedValueOnce(errorHttp(429));
		await sincronizarCola({
			request: retryRequest,
		} as unknown as AxiosInstance);
		expect(obtenerPendientesSnapshot()).toHaveLength(2);
	});

	it("reconoce RESPUESTA_ENCOLADA y permite descartar un elemento pendiente", () => {
		expect(esRespuestaEncolada(RESPUESTA_ENCOLADA)).toBe(true);
		expect(esRespuestaEncolada({ data: { ok: true } })).toBe(false);

		encolar(pesaje);
		const [item] = obtenerPendientesSnapshot();
		expect(item).toBeDefined();
		if (item) descartarPendiente(item.id);
		expect(obtenerPendientesSnapshot()).toHaveLength(0);
	});

	it("envía cada registro al rancho donde se anotó, aunque el activo sea otro", async () => {
		encolar(pesaje);
		useAuthStore.setState({ organizacionId: 20 });
		encolar(pesaje);
		// Guardado antes de existir los ranchos: va al que la migración creó, con el id de la cuenta
		const cola = JSON.parse(localStorage.getItem("cola-offline") ?? "[]");
		const { organizacionId: _, ...antiguo } = cola[0];
		localStorage.setItem(
			"cola-offline",
			JSON.stringify([...cola, { ...antiguo, id: "v" }]),
		);

		const request = vi.fn().mockResolvedValue({});
		await sincronizarCola({ request } as unknown as AxiosInstance);
		expect(
			request.mock.calls.map(([c]) => c.headers["X-Organizacion-Id"]),
		).toEqual(["10", "20", "1"]);
	});
});
