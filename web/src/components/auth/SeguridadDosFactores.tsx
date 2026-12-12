import { useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useEstadoDosFactores } from "@/modules/auth/hooks/useDosFactores";
import { CodigosRecuperacion } from "./CodigosRecuperacion";
import { ConfigurarDosFactores } from "./ConfigurarDosFactores";

export function SeguridadDosFactores() {
	const { data, isLoading } = useEstadoDosFactores();
	const [codigos, setCodigos] = useState<string[] | null>(null);

	return (
		<section className="space-y-4 text-left">
			<div className="flex items-center gap-2">
				<ShieldCheck className="size-5 text-primary" />
				<h2 className="font-semibold">Verificación en dos pasos</h2>
				{data?.activado && <Badge variant="secondary">Activada</Badge>}
			</div>
			{codigos ? (
				<CodigosRecuperacion
					codigos={codigos}
					textoContinuar="Hecho"
					onContinuar={() => setCodigos(null)}
				/>
			) : isLoading ? (
				<Loader2 className="size-4 animate-spin text-muted-foreground" />
			) : data?.activado ? (
				<p className="text-sm text-muted-foreground">
					Al iniciar sesión se te pedirá un código de tu app. Te quedan{" "}
					{data.codigosRestantes} códigos de recuperación.
				</p>
			) : (
				<>
					<p className="text-sm text-muted-foreground">
						Añade un código de tu móvil al iniciar sesión para proteger tu
						cuenta aunque alguien conozca tu contraseña.
					</p>
					<ConfigurarDosFactores
						onActivado={(r) => setCodigos(r.codigosRecuperacion)}
					/>
				</>
			)}
		</section>
	);
}
