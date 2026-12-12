import { Loader2, LogOut, MonitorSmartphone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	useRevocarSesion,
	useSesiones,
} from "@/modules/auth/hooks/useDosFactores";

const fecha = (iso: string) =>
	new Date(iso).toLocaleString("es", {
		dateStyle: "medium",
		timeStyle: "short",
	});

export function SesionesActivas() {
	const { data: sesiones = [], isLoading } = useSesiones();
	const revocar = useRevocarSesion();

	return (
		<section className="space-y-4 text-left">
			<div className="flex items-center gap-2">
				<MonitorSmartphone className="size-5 text-primary" />
				<h2 className="font-semibold">Sesiones activas</h2>
			</div>
			<p className="text-sm text-muted-foreground">
				Dispositivos con la sesión abierta. Al cerrar una, ese dispositivo
				dejará de tener acceso en unos minutos.
			</p>
			{isLoading ? (
				<Loader2 className="size-4 animate-spin text-muted-foreground" />
			) : (
				<ul className="space-y-2">
					{sesiones.map((s) => (
						<li
							key={s.id}
							className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card/50 p-3"
						>
							<div className="min-w-0 space-y-0.5">
								<p
									className="truncate text-sm font-medium"
									title={s.userAgent ?? undefined}
								>
									{s.userAgent ?? "Navegador desconocido"}
								</p>
								<p className="text-xs text-muted-foreground">
									{s.ip ?? "IP desconocida"} · Iniciada {fecha(s.iniciadaEn)} ·
									Último uso {fecha(s.ultimoUso)}
								</p>
							</div>
							{s.actual ? (
								<Badge variant="secondary">Esta sesión</Badge>
							) : (
								<Button
									type="button"
									size="sm"
									variant="outline"
									className="cursor-pointer shrink-0"
									disabled={revocar.isPending}
									onClick={() => revocar.mutate(s.id)}
								>
									<LogOut />
									Cerrar
								</Button>
							)}
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
