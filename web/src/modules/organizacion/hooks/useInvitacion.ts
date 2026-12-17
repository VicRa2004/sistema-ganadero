import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { queryKeys } from "@/lib/queryKeys";
import { useLogin } from "@/modules/auth/hooks/useLogin";
import { authService } from "@/modules/auth/services/authService";
import { useAuthStore } from "@/modules/auth/store/authStore";
import { organizacionService } from "../services/organizacionService";
import { asegurarRancho } from "../services/ranchoActivo";

export function useConsultarInvitacion(token: string) {
	return useQuery({
		queryKey: queryKeys.organizaciones.invitacion(token),
		queryFn: () => organizacionService.consultarInvitacion(token),
		enabled: !!token,
		retry: false,
	});
}

/** Crea la cuenta del correo invitado e inicia sesión con ella. */
export function useRegistrarConInvitacion() {
	const navigate = useNavigate();
	const { mutateAsync: login } = useLogin();

	return useMutation({
		meta: { successMessage: "Cuenta creada" },
		mutationFn: async (input: {
			token: string;
			email: string;
			name: string;
			password: string;
		}) => {
			const { email, ...datos } = input;
			await authService.register(datos);
			try {
				await login({ email, password: input.password });
			} catch {
				// La cuenta ya existe: que entre a mano
				navigate({ to: "/login" });
			}
		},
	});
}

/** Une al rancho la cuenta con la que se inició sesión y lo deja activo. */
export function useAceptarInvitacion() {
	const queryClient = useQueryClient();
	const navigate = useNavigate();

	return useMutation({
		meta: { successMessage: "Ya eres parte del rancho" },
		mutationFn: organizacionService.aceptarInvitacion,
		onSuccess: async ({ id }) => {
			await asegurarRancho(queryClient, true);
			useAuthStore.getState().setOrganizacion(id);
			navigate({ to: "/dashboard" });
		},
	});
}
