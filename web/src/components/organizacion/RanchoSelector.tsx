import { Building2 } from "lucide-react";
import { SELECT_FIELD_CLASS } from "@/components/CampoSelect";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/modules/auth/store/authStore";
import { useMisRanchos } from "@/modules/organizacion/hooks/useRanchos";

/** Rancho activo. Con uno solo muestra su nombre; con varios permite cambiar. */
export function RanchoSelector({ onCambio }: { onCambio?: () => void }) {
	const { ranchos, activo } = useMisRanchos();
	const setOrganizacion = useAuthStore((s) => s.setOrganizacion);

	if (!activo) return null;

	return (
		<div className="flex items-center gap-2 px-3 pt-4 text-left">
			<Building2 className="size-4 shrink-0 text-primary" aria-hidden />
			{ranchos.length === 1 ? (
				<p className="truncate text-sm font-semibold" title={activo.nombre}>
					{activo.nombre}
				</p>
			) : (
				<select
					aria-label="Rancho activo"
					value={activo.id}
					onChange={(e) => {
						setOrganizacion(Number(e.target.value));
						onCambio?.();
					}}
					className={cn(SELECT_FIELD_CLASS, "min-w-0 flex-1 font-semibold")}
				>
					{ranchos.map((r) => (
						<option key={r.id} value={r.id}>
							{r.nombre}
						</option>
					))}
				</select>
			)}
		</div>
	);
}
