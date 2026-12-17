import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/modules/auth/store/authStore";
import { organizacionService } from "./organizacionService";
import { asegurarRancho, olvidarDatosDelRancho } from "./ranchoActivo";

const ranchos = [
	{ id: 10, nombre: "A", rol: "DUENO" as const },
	{ id: 20, nombre: "B", rol: "MIEMBRO" as const },
];

describe("rancho activo", () => {
	let queryClient: QueryClient;
	const misRanchos = vi.spyOn(organizacionService, "misRanchos");
	const activo = () => useAuthStore.getState().organizacionId;

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
		misRanchos.mockResolvedValue(ranchos);
		useAuthStore.setState({ organizacionId: null });
	});

	it("conserva el elegido si sigue siendo suyo; si no, toma el primero o ninguno", async () => {
		const borrar = vi.fn();
		vi.stubGlobal("caches", { delete: borrar });
		useAuthStore.setState({ organizacionId: 20 });
		await asegurarRancho(queryClient, true);
		expect(activo()).toBe(20);
		expect(borrar).not.toHaveBeenCalled();

		useAuthStore.setState({ organizacionId: 99 });
		await asegurarRancho(queryClient, true);
		expect(activo()).toBe(10);
		expect(borrar).toHaveBeenCalledWith("ganadero-api");
		vi.unstubAllGlobals();

		misRanchos.mockResolvedValue([]);
		await asegurarRancho(queryClient, true);
		expect(activo()).toBeNull();
	});

	it("sin red sigue con el último rancho activo", async () => {
		useAuthStore.setState({ organizacionId: 20 });
		misRanchos.mockRejectedValue(new Error("sin red"));
		await asegurarRancho(queryClient, true);
		expect(activo()).toBe(20);
	});

	it("al cambiar de rancho solo conserva los permisos y la lista de ranchos", () => {
		queryClient.setQueryData(["ganado", "list"], ["vaca de A"]);
		queryClient.setQueryData(["dashboard", "resumen"], {});
		queryClient.setQueryData(["auth", "permissions", 1], []);
		queryClient.setQueryData(["organizaciones", "mias"], ranchos);
		olvidarDatosDelRancho(queryClient);
		expect(
			queryClient
				.getQueryCache()
				.getAll()
				.map((q) => q.queryKey[0]),
		).toEqual(["auth", "organizaciones"]);
	});

	it("otra cuenta no hereda el rancho activo del dispositivo", () => {
		const entrar = (id: number) =>
			useAuthStore.getState().login("t", { id } as never);
		entrar(1);
		useAuthStore.getState().setOrganizacion(10);
		entrar(1);
		expect(activo()).toBe(10);
		entrar(2);
		expect(activo()).toBeNull();
	});
});
