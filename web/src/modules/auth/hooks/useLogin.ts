import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { queryKeys } from "@/lib/queryKeys";
import { authService } from "../services/authService";
import { useAuthStore } from "../store/authStore";
import type { AuthResponse, DesafioDosFactores } from "../types";

/** Guarda la sesión, carga los permisos y entra al dashboard. Lo usan el login y el 2FA. */
export function useCompletarSesion() {
	const loginStore = useAuthStore((state) => state.login);
	const setPermissions = useAuthStore((state) => state.setPermissions);
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	// Quien llega desde una invitación vuelve a ella para aceptarla
	const { invitacion } = useSearch({ strict: false });

	return async (response: AuthResponse) => {
		// Guardar temporalmente el token para que el interceptor lo adjunte en /permissions
		useAuthStore.getState().setAccessToken(response.accessToken);
		let formattedPermissions: string[];
		try {
			const permissionsData = await authService.getPermissions(
				response.user.id,
			);
			formattedPermissions = permissionsData.map(
				(p) => `${p.resource}:${p.action}`,
			);
		} catch (error) {
			useAuthStore.getState().setAccessToken(null);
			throw error;
		}

		loginStore(response.accessToken, response.user);
		setPermissions(formattedPermissions);
		queryClient.setQueryData(
			queryKeys.auth.permissions(response.user.id),
			formattedPermissions,
		);
		if (invitacion) {
			navigate({ to: "/invitacion", search: { token: invitacion } });
		} else {
			navigate({ to: "/dashboard" });
		}
	};
}

/** Devuelve el desafío si falta el segundo factor; si no, completa la sesión y devuelve null. */
export function useLogin() {
	const completarSesion = useCompletarSesion();

	return useMutation({
		mutationFn: async (
			credentials: Record<string, string>,
		): Promise<DesafioDosFactores | null> => {
			const response = await authService.login(credentials);
			if ("requiere2fa" in response) return response;
			await completarSesion(response);
			return null;
		},
	});
}
