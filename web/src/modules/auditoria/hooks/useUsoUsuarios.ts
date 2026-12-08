import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { auditoriaService } from "../services/auditoriaService";

export function useUsoUsuarios(dias: number) {
	return useQuery({
		placeholderData: keepPreviousData,
		queryKey: queryKeys.auditoria.uso(dias),
		queryFn: () => auditoriaService.uso(dias),
	});
}
