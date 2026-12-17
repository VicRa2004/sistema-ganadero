import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import { ListaEstado } from "@/components/ListaEstado";
import { buttonVariants } from "@/components/ui/button";
import { usePermissions } from "@/modules/auth/hooks/usePermissions";
import { useMisRanchos } from "@/modules/organizacion/hooks/useRanchos";
import { asegurarRancho } from "@/modules/organizacion/services/ranchoActivo";

/** Sustituye a las pantallas de datos cuando la cuenta no tiene ningún rancho. */
export function SinRancho() {
	const queryClient = useQueryClient();
	const { isAdmin } = usePermissions();
	const { isError } = useMisRanchos();

	if (isError) {
		return (
			<div className="py-6">
				<ListaEstado
					isLoading={false}
					isError
					onRetry={() => asegurarRancho(queryClient, true)}
				/>
			</div>
		);
	}

	return (
		<section className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
			<div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
				<Building2 className="size-6" aria-hidden />
			</div>
			<h1 className="text-2xl font-extrabold tracking-tight">
				No perteneces a ningún rancho
			</h1>
			<p className="text-sm text-muted-foreground">
				{isAdmin
					? "Administras la plataforma, pero los datos de cada rancho solo los ven sus miembros."
					: "Pide al dueño de tu rancho que te invite con el correo de esta cuenta. Recibirás un enlace para unirte."}
			</p>
			{isAdmin && (
				<Link to="/dashboard/ranchos" className={buttonVariants()}>
					Administrar ranchos
				</Link>
			)}
		</section>
	);
}
