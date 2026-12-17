import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { useAuthStore } from "@/modules/auth/store/authStore";
import { organizacionService } from "../services/organizacionService";
import { asegurarRancho, misRanchosQuery } from "../services/ranchoActivo";

/** Ranchos de la cuenta y cuál está activo. */
export function useMisRanchos() {
	const organizacionId = useAuthStore((s) => s.organizacionId);
	const { data: ranchos = [], isError } = useQuery(misRanchosQuery);
	return {
		ranchos,
		isError,
		activo: ranchos.find((r) => r.id === organizacionId),
	};
}

export function useListarRanchos(page: number, limit: number) {
	return useQuery({
		placeholderData: keepPreviousData,
		queryKey: queryKeys.organizaciones.todas({ page, limit }),
		queryFn: () => organizacionService.listarTodos(page, limit),
	});
}

export function useCrearRancho() {
	const queryClient = useQueryClient();
	return useMutation({
		meta: { successMessage: "Rancho creado" },
		mutationFn: organizacionService.crear,
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: queryKeys.organizaciones.todas(),
			});
			// El ADMIN puede haberse puesto a sí mismo como dueño
			return asegurarRancho(queryClient, true);
		},
	});
}
