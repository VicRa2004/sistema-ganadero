import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { organizacionService } from "../services/organizacionService";

export function useListarMiembros() {
	return useQuery({
		queryKey: queryKeys.miembros.list(),
		queryFn: organizacionService.listarMiembros,
	});
}

export function useListarInvitaciones() {
	return useQuery({
		queryKey: queryKeys.miembros.invitaciones(),
		queryFn: organizacionService.listarInvitaciones,
	});
}

function useMutacionMiembros<T>(
	mutationFn: (input: T) => Promise<void>,
	successMessage: string,
) {
	const queryClient = useQueryClient();
	return useMutation({
		meta: { successMessage },
		mutationFn,
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: queryKeys.miembros.all }),
	});
}

export const useCambiarRolMiembro = () =>
	useMutacionMiembros(organizacionService.cambiarRol, "Rol actualizado");

export const useExpulsarMiembro = () =>
	useMutacionMiembros(organizacionService.expulsar, "Miembro expulsado");

export const useInvitarMiembro = () =>
	useMutacionMiembros(organizacionService.invitar, "Invitación enviada");

export const useRevocarInvitacion = () =>
	useMutacionMiembros(
		organizacionService.revocarInvitacion,
		"Invitación anulada",
	);
