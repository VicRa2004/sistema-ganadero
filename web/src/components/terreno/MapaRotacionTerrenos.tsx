import { useEffect, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import L from "leaflet";
import { Map as MapIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { puntosDePoligono } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { useRotacionTerrenos } from "@/modules/terreno/hooks/useRotacionTerrenos";
import type { RotacionTerrenoDto } from "@/modules/terreno/types";
import { crearMapa } from "./leaflet";

// Clases de color por ocupación (fill/stroke para el polígono, bg para la leyenda)
const NIVELES = {
	descanso: {
		etiqueta: "En descanso",
		clase: "fill-chart-3 stroke-chart-3",
		bg: "bg-chart-3",
	},
	normal: {
		etiqueta: "Ocupado",
		clase: "fill-chart-1 stroke-chart-1",
		bg: "bg-chart-1",
	},
	alta: {
		etiqueta: "Ocupación alta (≥85%)",
		clase: "fill-chart-2 stroke-chart-2",
		bg: "bg-chart-2",
	},
	exceso: {
		etiqueta: "Sobre capacidad",
		clase: "fill-destructive stroke-destructive",
		bg: "bg-destructive",
	},
} as const;

function nivelOcupacion(t: RotacionTerrenoDto): keyof typeof NIVELES {
	if (t.cabezas === 0) return "descanso";
	const ratio = t.cabezas / t.capacidadMaxima;
	if (ratio > 1) return "exceso";
	return ratio >= 0.85 ? "alta" : "normal";
}

function textoEstado(t: RotacionTerrenoDto): string {
	if (t.dias === null) return "Sin uso registrado";
	const dias = `${t.dias} ${t.dias === 1 ? "día" : "días"}`;
	return t.estado === "OCUPADO"
		? `Ocupado hace ${dias}`
		: `Descansa hace ${dias}`;
}

function Mapa({
	terrenos,
	onSelect,
}: {
	terrenos: RotacionTerrenoDto[];
	onSelect: (id: number) => void;
}) {
	const contenedor = useRef<HTMLDivElement>(null);
	const onSelectRef = useRef(onSelect);
	onSelectRef.current = onSelect;

	useEffect(() => {
		if (!contenedor.current) return;
		const mapa = crearMapa(contenedor.current);
		const grupo = L.featureGroup().addTo(mapa);
		for (const t of terrenos) {
			if (!t.poligono) continue;
			// innerText evita inyectar HTML desde el nombre del terreno
			const info = document.createElement("div");
			info.innerText = `${t.nombre}\n${t.cabezas}/${t.capacidadMaxima} cabezas · ${t.extensionHectareas} ha\n${textoEstado(t)}`;
			L.polygon(puntosDePoligono(t.poligono), {
				className: NIVELES[nivelOcupacion(t)].clase,
			})
				.bindTooltip(info)
				.on("click", () => onSelectRef.current(t.id))
				.addTo(grupo);
		}
		if (grupo.getLayers().length > 0)
			mapa.fitBounds(grupo.getBounds(), { maxZoom: 17 });
		return () => {
			mapa.remove();
		};
	}, [terrenos]);

	return (
		<div
			ref={contenedor}
			className="h-80 w-full rounded-lg border border-border z-0"
			role="img"
			aria-label="Mapa de terrenos coloreado por ocupación"
		/>
	);
}

/** Mapa de ocupación y tabla de rotación: días que cada potrero lleva ocupado o en descanso. */
export function MapaRotacionTerrenos() {
	const navigate = useNavigate();
	const { data, isLoading, isError } = useRotacionTerrenos();
	const conPoligono = data?.some((t) => t.poligono) ?? false;

	return (
		<Card className="border border-border bg-card/60 shadow-sm">
			<CardHeader className="pb-3">
				<CardTitle className="flex items-center gap-2 text-base font-semibold">
					<MapIcon className="size-4 text-primary" />
					Mapa y rotación de potreros
				</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4">
				{isLoading && (
					<p className="text-sm text-muted-foreground">Cargando…</p>
				)}
				{isError && (
					<p className="text-sm text-destructive">
						No se pudo cargar la rotación.
					</p>
				)}
				{data && conPoligono && (
					<Mapa
						terrenos={data}
						onSelect={(id) =>
							navigate({
								to: "/dashboard/terrenos/$id",
								params: { id: String(id) },
							})
						}
					/>
				)}
				{data && !conPoligono && data.length > 0 && (
					<p className="text-sm text-muted-foreground">
						Traza el contorno de un terreno al editarlo para verlo en el mapa.
					</p>
				)}
				{data && data.length > 0 && (
					<>
						<ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
							{Object.values(NIVELES).map((n) => (
								<li key={n.etiqueta} className="flex items-center gap-1.5">
									<span
										className={cn("size-2.5 rounded-full", n.bg)}
										aria-hidden
									/>
									{n.etiqueta}
								</li>
							))}
						</ul>
						<div className="overflow-x-auto">
							<table className="w-full text-sm">
								<thead className="text-left text-xs text-muted-foreground">
									<tr>
										<th className="py-2 pr-4 font-medium">Terreno</th>
										<th className="py-2 pr-4 font-medium">Estado</th>
										<th className="py-2 pr-4 font-medium">Cabezas</th>
										<th className="py-2 font-medium">Carga (cab/ha)</th>
									</tr>
								</thead>
								<tbody>
									{data.map((t) => {
										const nivel = NIVELES[nivelOcupacion(t)];
										return (
											<tr key={t.id} className="border-t border-border">
												<td className="py-2 pr-4 font-medium">{t.nombre}</td>
												<td className="py-2 pr-4">
													<Badge variant="outline" className="gap-1.5">
														<span
															className={cn("size-2 rounded-full", nivel.bg)}
															aria-hidden
														/>
														{textoEstado(t)}
													</Badge>
												</td>
												<td className="py-2 pr-4">
													{t.cabezas}/{t.capacidadMaxima}
												</td>
												<td className="py-2">
													{t.extensionHectareas > 0
														? (t.cabezas / t.extensionHectareas).toFixed(2)
														: "—"}
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					</>
				)}
			</CardContent>
		</Card>
	);
}
