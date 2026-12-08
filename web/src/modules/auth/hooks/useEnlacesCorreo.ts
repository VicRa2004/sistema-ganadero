import { useMutation } from "@tanstack/react-query";
import { authService } from "../services/authService";

export function useVerificarEmail() {
	return useMutation({ mutationFn: authService.verificarEmail });
}

export function useSolicitarRecuperacion() {
	return useMutation({ mutationFn: authService.solicitarRecuperacion });
}

export function useRestablecerPassword() {
	return useMutation({
		meta: {
			successMessage: "Contraseña actualizada. Inicia sesión con la nueva.",
		},
		mutationFn: authService.restablecerPassword,
	});
}
