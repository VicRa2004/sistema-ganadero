import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { comprimirImagen } from "@/lib/comprimirImagen";
import { queryKeys } from "@/lib/queryKeys";
import { tratamientoMedicoService } from "../services/tratamientoMedicoService";

export function useListarAdjuntosTratamiento(id: number) {
	return useQuery({
		queryKey: queryKeys.tratamientosMedicos.adjuntos(id),
		queryFn: () => tratamientoMedicoService.listarAdjuntos(id),
	});
}

export function useAgregarAdjuntosTratamiento(id: number) {
	const queryClient = useQueryClient();

	return useMutation({
		meta: { successMessage: "Adjuntos agregados" },
		mutationFn: async (archivos: File[]) => {
			for (const archivo of archivos) {
				await tratamientoMedicoService.agregarAdjunto(
					id,
					await comprimirImagen(archivo),
				);
			}
		},
		// También si falla a medias: los archivos anteriores ya se guardaron
		onSettled: () =>
			queryClient.invalidateQueries({
				queryKey: queryKeys.tratamientosMedicos.adjuntos(id),
			}),
	});
}

export function useEliminarAdjuntoTratamiento(id: number) {
	const queryClient = useQueryClient();

	return useMutation({
		meta: { successMessage: "Adjunto eliminado" },
		mutationFn: (adjuntoId: number) =>
			tratamientoMedicoService.eliminarAdjunto(id, adjuntoId),
		onSuccess: () =>
			queryClient.invalidateQueries({
				queryKey: queryKeys.tratamientosMedicos.adjuntos(id),
			}),
	});
}
