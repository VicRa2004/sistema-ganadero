import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { authService } from "../services/authService";
import type { AuthResponse } from "../types";
import { useCompletarSesion } from "./useLogin";

export function useVerificarDosFactores() {
	const completarSesion = useCompletarSesion();
	return useMutation({
		mutationFn: async (input: { tokenDesafio: string; codigo: string }) =>
			completarSesion(await authService.verificarDosFactores(input)),
	});
}

/** Para terminar el login tras activar el 2FA (después de mostrar los códigos de recuperación). */
export function useEntrarTrasActivar() {
	const completarSesion = useCompletarSesion();
	return useMutation({
		mutationFn: (sesion: AuthResponse) => completarSesion(sesion),
	});
}

export function useConfigurarDosFactores() {
	return useMutation({ mutationFn: authService.configurarDosFactores });
}

export function useActivarDosFactores() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: authService.activarDosFactores,
		onSuccess: () =>
			queryClient.invalidateQueries({
				queryKey: queryKeys.auth.dosFactores(),
			}),
	});
}

export function useEstadoDosFactores() {
	return useQuery({
		queryKey: queryKeys.auth.dosFactores(),
		queryFn: authService.estadoDosFactores,
	});
}

export function useSesiones() {
	return useQuery({
		queryKey: queryKeys.auth.sesiones(),
		queryFn: authService.listarSesiones,
	});
}

export function useRevocarSesion() {
	const queryClient = useQueryClient();
	return useMutation({
		meta: { successMessage: "Sesión cerrada" },
		mutationFn: authService.revocarSesion,
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: queryKeys.auth.sesiones() }),
	});
}
