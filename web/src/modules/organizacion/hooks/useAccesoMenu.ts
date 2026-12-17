import { usePermissions } from "@/modules/auth/hooks/usePermissions";
import { useAuthStore } from "@/modules/auth/store/authStore";
import { rolesGestionables } from "../types";
import { useMisRanchos } from "./useRanchos";

/** Pantallas de la cuenta o de la plataforma: funcionan sin rancho activo. */
const SIN_RANCHO = ["ranchos", "usuarios", "razas", "auditoria", "perfil"];

export const necesitaRancho = (ruta: string): boolean =>
	!SIN_RANCHO.includes(ruta.split("/")[2] ?? "");

/** Qué enlaces del panel se muestran según el rancho activo y los permisos. */
export function useAccesoMenu() {
	const { can, isAdmin } = usePermissions();
	const conRancho = useAuthStore((s) => s.organizacionId !== null);
	const { activo } = useMisRanchos();

	return {
		visible: (href: string): boolean => {
			if (href === "/dashboard/ranchos") return isAdmin;
			if (href === "/dashboard/miembros") {
				return rolesGestionables(activo?.rol).length > 0;
			}
			return conRancho || !necesitaRancho(href);
		},
		permitido: (resource: string): boolean =>
			resource === "" || can(resource, "read"),
	};
}
