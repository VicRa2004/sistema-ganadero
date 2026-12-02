import { useRef, useState } from "react";
import { Images, Loader2, Plus, Trash2 } from "lucide-react";
import { ConfirmarDialog } from "@/components/ConfirmarDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePermissions } from "@/modules/auth/hooks/usePermissions";
import {
	useAgregarFotosGanado,
	useEliminarFotoGanado,
	useListarFotosGanado,
} from "@/modules/ganado/hooks/useFotosGanado";

const baseApiUrl =
	(import.meta.env.VITE_API_URL as string)?.replace("/api", "") || "";

export function FotosGanadoCard({ ganadoId }: { ganadoId: number }) {
	const canUpdate = usePermissions().can("ganado", "update");
	const { data, isLoading, isError } = useListarFotosGanado(ganadoId);
	const agregar = useAgregarFotosGanado(ganadoId);
	const eliminar = useEliminarFotoGanado(ganadoId);
	const inputRef = useRef<HTMLInputElement>(null);
	const [aEliminar, setAEliminar] = useState<number | null>(null);

	return (
		<Card className="border border-border bg-card/60 shadow-sm">
			<CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
				<CardTitle className="flex items-center gap-2 text-base font-semibold">
					<Images className="size-4 text-primary" />
					Fotos
				</CardTitle>
				{canUpdate && (
					<div>
						<input
							ref={inputRef}
							type="file"
							accept="image/jpeg,image/png,image/webp"
							multiple
							className="hidden"
							aria-label="Agregar fotos"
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
							Agregar fotos
						</Button>
					</div>
				)}
			</CardHeader>
			<CardContent>
				{isLoading && (
					<p className="text-sm text-muted-foreground">Cargando…</p>
				)}
				{isError && (
					<p className="text-sm text-destructive">
						No se pudieron cargar las fotos.
					</p>
				)}
				{data?.length === 0 && (
					<p className="text-sm text-muted-foreground">Sin fotos.</p>
				)}
				{data && data.length > 0 && (
					<ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
						{data.map((foto) => {
							const fecha = new Date(foto.fecha).toLocaleDateString("es-MX");
							return (
								<li key={foto.id} className="space-y-1">
									<a
										href={`${baseApiUrl}${foto.ruta}`}
										target="_blank"
										rel="noreferrer"
									>
										<img
											src={`${baseApiUrl}${foto.ruta}`}
											alt={`Foto del ${fecha}`}
											loading="lazy"
											className="aspect-square w-full rounded-lg border border-border object-cover"
										/>
									</a>
									<div className="flex items-center justify-between">
										<time
											dateTime={foto.fecha}
											className="text-xs text-muted-foreground"
										>
											{fecha}
										</time>
										{canUpdate && (
											<Button
												type="button"
												variant="ghost"
												size="icon"
												aria-label={`Eliminar foto del ${fecha}`}
												onClick={() => setAEliminar(foto.id)}
											>
												<Trash2 className="size-4" />
											</Button>
										)}
									</div>
								</li>
							);
						})}
					</ul>
				)}
			</CardContent>

			<ConfirmarDialog
				open={aEliminar !== null}
				onOpenChange={(open) => !open && setAEliminar(null)}
				titulo="¿Eliminar foto?"
				descripcion="La foto se borrará definitivamente."
				isPending={eliminar.isPending}
				onConfirm={() =>
					aEliminar !== null &&
					eliminar.mutate(aEliminar, { onSuccess: () => setAEliminar(null) })
				}
			/>
		</Card>
	);
}
