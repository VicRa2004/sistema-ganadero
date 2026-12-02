import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { comprimirImagen } from "@/lib/comprimirImagen";
import { queryKeys } from "@/lib/queryKeys";
import { ganadoService } from "../services/ganadoService";

export function useListarFotosGanado(id: number) {
	return useQuery({
		queryKey: queryKeys.ganado.fotos(id),
		queryFn: () => ganadoService.listarFotos(id),
	});
}

export function useAgregarFotosGanado(id: number) {
	const queryClient = useQueryClient();

	return useMutation({
		meta: { successMessage: "Fotos agregadas" },
		mutationFn: async (archivos: File[]) => {
			for (const archivo of archivos) {
				await ganadoService.agregarFoto(id, await comprimirImagen(archivo));
			}
		},
		// También si falla a medias: los archivos anteriores ya se guardaron
		onSettled: () =>
			queryClient.invalidateQueries({ queryKey: queryKeys.ganado.fotos(id) }),
	});
}

export function useEliminarFotoGanado(id: number) {
	const queryClient = useQueryClient();

	return useMutation({
		meta: { successMessage: "Foto eliminada" },
		mutationFn: (fotoId: number) => ganadoService.eliminarFoto(id, fotoId),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: queryKeys.ganado.fotos(id) }),
	});
}
