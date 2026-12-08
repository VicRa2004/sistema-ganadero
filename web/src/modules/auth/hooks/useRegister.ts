import { useMutation } from "@tanstack/react-query";
import { authService } from "../services/authService";

/** Registro: no inicia sesión; la cuenta se activa con el enlace que llega por correo. */
export function useRegister() {
	return useMutation({ mutationFn: authService.register });
}
