import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { terrenoService } from "../services/terrenoService";

export function useRotacionTerrenos() {
	return useQuery({
		queryKey: queryKeys.terrenos.rotacion(),
		queryFn: () => terrenoService.rotacion(),
	});
}
