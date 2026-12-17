import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "@/modules/auth/store/authStore";
import { api } from "./axios";
import { CABECERA_RANCHO } from "./colaOffline";

const adaptador = api.defaults.adapter;
const sinAcceso = (config: InternalAxiosRequestConfig) =>
	Promise.reject(
		new AxiosError("x", undefined, config, null, {
			status: 403,
			statusText: "",
			headers: {},
			config,
			data: { error: { details: { motivo: "RANCHO" } } },
		}),
	);

describe("api: rancho activo", () => {
	beforeEach(() => {
		useAuthStore.setState({ accessToken: "t", organizacionId: 10 });
	});
	afterEach(() => {
		api.defaults.adapter = adaptador;
	});

	it("envía el rancho activo salvo que la petición ya traiga el suyo", async () => {
		const enviados: unknown[] = [];
		api.defaults.adapter = async (config) => {
			enviados.push(config.headers[CABECERA_RANCHO]);
			return { data: {}, status: 200, statusText: "", headers: {}, config };
		};
		await api.get("/ganado");
		await api.get("/ganado", { headers: { [CABECERA_RANCHO]: "20" } });
		expect(enviados).toEqual(["10", "20"]);
	});

	it("suelta el rancho si la API dice que ya no tiene acceso", async () => {
		api.defaults.adapter = sinAcceso;
		await expect(api.get("/ganado")).rejects.toThrow();
		expect(useAuthStore.getState().organizacionId).toBeNull();
	});

	it("un rechazo de otro rancho (petición antigua o pendiente) no cambia el activo", async () => {
		api.defaults.adapter = sinAcceso;
		await expect(
			api.get("/ganado", { headers: { [CABECERA_RANCHO]: "20" } }),
		).rejects.toThrow();
		expect(useAuthStore.getState().organizacionId).toBe(10);
	});
});
