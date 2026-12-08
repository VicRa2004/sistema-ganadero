import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { poligonoDePuntos, puntosDePoligono } from "@/lib/geo";
import type { Poligono } from "@/modules/terreno/types";
import { crearMapa } from "./leaflet";

interface PoligonoEditorProps {
	value: Poligono | null;
	onChange: (poligono: Poligono | null) => void;
	disabled?: boolean;
}

/** Traza el contorno del terreno: cada clic en el mapa añade un vértice. */
export function PoligonoEditor({
	value,
	onChange,
	disabled,
}: PoligonoEditorProps) {
	const contenedor = useRef<HTMLDivElement>(null);
	const mapa = useRef<L.Map | null>(null);
	const capa = useRef<L.Polygon | null>(null);
	const [puntos, setPuntos] = useState(() => puntosDePoligono(value));
	const onChangeRef = useRef(onChange);
	onChangeRef.current = onChange;

	// biome-ignore lint/correctness/useExhaustiveDependencies: el mapa se crea una sola vez
	useEffect(() => {
		if (!contenedor.current) return;
		const m = crearMapa(contenedor.current);
		mapa.current = m;
		capa.current = L.polygon([], {
			className: "fill-primary stroke-primary",
		}).addTo(m);
		const inicial = puntosDePoligono(value);
		if (inicial.length > 0) {
			m.fitBounds(L.latLngBounds(inicial), { maxZoom: 17 });
		} else {
			m.locate({ setView: true, maxZoom: 16 });
		}
		// El diálogo se anima al abrir: recalcular tamaño cuando ya es visible
		const t = setTimeout(() => m.invalidateSize(), 250);
		return () => {
			clearTimeout(t);
			m.remove();
		};
	}, []);

	useEffect(() => {
		const m = mapa.current;
		if (!m || disabled) return;
		const alClic = (e: L.LeafletMouseEvent) =>
			setPuntos((p) => {
				const nuevos: [number, number][] = [...p, [e.latlng.lat, e.latlng.lng]];
				onChangeRef.current(poligonoDePuntos(nuevos));
				return nuevos;
			});
		m.on("click", alClic);
		return () => {
			m.off("click", alClic);
		};
	}, [disabled]);

	useEffect(() => {
		capa.current?.setLatLngs(puntos);
	}, [puntos]);

	const cambiar = (nuevos: [number, number][]) => {
		setPuntos(nuevos);
		onChange(poligonoDePuntos(nuevos));
	};

	return (
		<div className="space-y-2">
			<div
				ref={contenedor}
				className="h-64 w-full rounded-lg border border-border z-0"
				role="application"
				aria-label="Mapa para trazar el contorno del terreno"
			/>
			<div className="flex items-center justify-between gap-2">
				<p className="text-xs text-muted-foreground">
					{puntos.length < 3
						? "Haz clic en el mapa para marcar al menos 3 vértices."
						: `${puntos.length} vértices.`}
				</p>
				<div className="flex gap-2">
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={disabled || puntos.length === 0}
						onClick={() => cambiar(puntos.slice(0, -1))}
					>
						<Undo2 className="size-3.5" />
						Deshacer
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={disabled || puntos.length === 0}
						onClick={() => cambiar([])}
					>
						<Trash2 className="size-3.5" />
						Borrar
					</Button>
				</div>
			</div>
		</div>
	);
}
