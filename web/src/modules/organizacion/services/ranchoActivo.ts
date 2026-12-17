import { type QueryClient, queryOptions } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { useAuthStore } from "@/modules/auth/store/authStore";
import { organizacionService } from "./organizacionService";

/** Caché de lectura offline. Debe coincidir con public/sw.js */
export const CACHE_API = "ganadero-api";

export const misRanchosQuery = queryOptions({
	queryKey: queryKeys.organizaciones.mias(),
	queryFn: () => organizacionService.misRanchos(),
});

/**
 * Deja activo un rancho del que la cuenta sea miembro: conserva el elegido si sigue en la lista y,
 * si no, toma el primero (o ninguno). La API vuelve a validarlo en cada petición.
 */
export async function asegurarRancho(
	queryClient: QueryClient,
	recargar = false,
): Promise<void> {
	let ranchos: { id: number }[];
	try {
		ranchos = await queryClient.fetchQuery({
			...misRanchosQuery,
			...(recargar && { staleTime: 0 }),
		});
	} catch {
		return; // Sin red se sigue con el último rancho activo
	}
	const { organizacionId, setOrganizacion } = useAuthStore.getState();
	if (!ranchos.some((r) => r.id === organizacionId)) {
		// Perdió el acceso: lo que se guardó de ese rancho no se queda en el dispositivo
		window.caches?.delete(CACHE_API);
		setOrganizacion(ranchos[0]?.id ?? null);
	}
}

/** Al cambiar de rancho no puede quedar en memoria ningún dato del anterior. */
export function olvidarDatosDelRancho(queryClient: QueryClient): void {
	const globales: unknown[] = [
		queryKeys.auth.all[0],
		queryKeys.organizaciones.mias()[0],
	];
	queryClient.removeQueries({
		predicate: (q) => !globales.includes(q.queryKey[0]),
	});
}
