import { useRef, useState } from "react";
import { Loader2, Paperclip, Plus, Trash2 } from "lucide-react";
import { ConfirmarDialog } from "@/components/ConfirmarDialog";
import { Button } from "@/components/ui/button";
import { usePermissions } from "@/modules/auth/hooks/usePermissions";
import {
	useAgregarAdjuntosTratamiento,
	useEliminarAdjuntoTratamiento,
	useListarAdjuntosTratamiento,
} from "@/modules/tratamiento-medico/hooks/useAdjuntosTratamiento";

const baseApiUrl =
	(import.meta.env.VITE_API_URL as string)?.replace("/api", "") || "";

export function AdjuntosTratamiento({
	tratamientoId,
}: {
	tratamientoId: number;
}) {
	const canUpdate = usePermissions().can("tratamientos-medicos", "update");
	const { data, isLoading, isError } =
		useListarAdjuntosTratamiento(tratamientoId);
	const agregar = useAgregarAdjuntosTratamiento(tratamientoId);
	const eliminar = useEliminarAdjuntoTratamiento(tratamientoId);
	const inputRef = useRef<HTMLInputElement>(null);
	const [aEliminar, setAEliminar] = useState<number | null>(null);

	return (
		<section className="space-y-2 text-xs">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h4 className="font-semibold text-foreground">Adjuntos</h4>
				{canUpdate && (
					<div>
						<input
							ref={inputRef}
							type="file"
							accept="application/pdf,image/jpeg,image/png,image/webp"
							multiple
							className="hidden"
							aria-label="Agregar adjuntos"
							onChange={(e) => {
								const archivos = Array.from(e.target.files ?? []);
								e.target.value = "";
								if (archivos.length > 0) agregar.mutate(archivos);
							}}
						/>
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="gap-2"
							disabled={agregar.isPending}
							onClick={() => inputRef.current?.click()}
						>
							{agregar.isPending ? (
								<Loader2 className="size-4 animate-spin" />
							) : (
								<Plus className="size-4" />
							)}
							Agregar adjuntos
						</Button>
					</div>
				)}
			</div>
			{isLoading && <p className="text-muted-foreground">Cargando…</p>}
			{isError && (
				<p className="text-destructive">No se pudieron cargar los adjuntos.</p>
			)}
			{data?.length === 0 && (
				<p className="text-muted-foreground">
					Sin recetas ni resultados adjuntos.
				</p>
			)}
			{data && data.length > 0 && (
				<ul className="max-h-40 space-y-1 overflow-y-auto">
					{data.map((adjunto) => (
						<li key={adjunto.id} className="flex items-center gap-2">
							<a
								href={`${baseApiUrl}${adjunto.ruta}`}
								target="_blank"
								rel="noreferrer"
								className="flex min-w-0 flex-1 items-center gap-2 hover:underline"
							>
								<Paperclip className="size-3.5 shrink-0" />
								<span className="truncate">{adjunto.nombre}</span>
							</a>
							<time dateTime={adjunto.fecha} className="text-muted-foreground">
								{new Date(adjunto.fecha).toLocaleDateString("es-MX")}
							</time>
							{canUpdate && (
								<Button
									type="button"
									variant="ghost"
									size="icon"
									aria-label={`Eliminar ${adjunto.nombre}`}
									onClick={() => setAEliminar(adjunto.id)}
								>
									<Trash2 className="size-4" />
								</Button>
							)}
						</li>
					))}
				</ul>
			)}

			<ConfirmarDialog
				open={aEliminar !== null}
				onOpenChange={(open) => !open && setAEliminar(null)}
				titulo="¿Eliminar adjunto?"
				descripcion="El archivo se borrará definitivamente."
				isPending={eliminar.isPending}
				onConfirm={() =>
					aEliminar !== null &&
					eliminar.mutate(aEliminar, { onSuccess: () => setAEliminar(null) })
				}
			/>
		</section>
	);
}
