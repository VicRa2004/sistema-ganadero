import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Camera, Loader2, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { idDeCodigoQr } from "@/lib/etiquetasQr";
import { useBuscarGanadoPorCodigo } from "@/modules/ganado/hooks/useBuscarGanadoPorCodigo";

// BarcodeDetector aún no está en lib.dom de TypeScript
interface BarcodeDetectorLike {
	detect(fuente: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
type BarcodeDetectorCtor = new (opciones?: {
	formats?: string[];
}) => BarcodeDetectorLike;
const BarcodeDetector = (
	globalThis as { BarcodeDetector?: BarcodeDetectorCtor }
).BarcodeDetector;

/** Abre la cámara y devuelve el primer código leído. */
function CamaraDialog({
	open,
	onOpenChange,
	onCodigo,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onCodigo: (codigo: string) => void;
}) {
	const video = useRef<HTMLVideoElement>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!open || !BarcodeDetector) return;
		let activo = true;
		let stream: MediaStream | null = null;
		const detector = new BarcodeDetector({
			formats: ["qr_code", "code_128", "code_39", "ean_13"],
		});
		(async () => {
			try {
				const obtenido = await navigator.mediaDevices.getUserMedia({
					video: { facingMode: "environment" },
				});
				if (!activo || !video.current) {
					for (const pista of obtenido.getTracks()) pista.stop();
					return;
				}
				stream = obtenido;
				video.current.srcObject = stream;
				await video.current.play();
				while (activo && video.current) {
					const [leido] = await detector.detect(video.current);
					if (leido?.rawValue) {
						onCodigo(leido.rawValue);
						return;
					}
					await new Promise((r) => setTimeout(r, 250));
				}
			} catch {
				if (activo) setError("No se pudo usar la cámara. Revisa los permisos.");
			}
		})();
		return () => {
			activo = false;
			setError(null);
			for (const pista of stream?.getTracks() ?? []) pista.stop();
		};
	}, [open, onCodigo]);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Escanear código</DialogTitle>
					<DialogDescription>
						Apunta la cámara al QR de la etiqueta o al código de barras del
						arete.
					</DialogDescription>
				</DialogHeader>
				{error ? (
					<p className="text-sm text-destructive">{error}</p>
				) : (
					<video
						ref={video}
						className="w-full rounded-lg bg-muted aspect-video object-cover"
						muted
						playsInline
					/>
				)}
			</DialogContent>
		</Dialog>
	);
}

/**
 * Abre la ficha de un animal por su arete. Los lectores RFID tipo teclado (HID)
 * escriben el código y pulsan Enter en el campo; la cámara usa BarcodeDetector.
 */
export function EscanerGanado() {
	const navigate = useNavigate();
	const [codigo, setCodigo] = useState("");
	const [camaraAbierta, setCamaraAbierta] = useState(false);
	const { mutate: buscar, isPending } = useBuscarGanadoPorCodigo();

	const abrirFicha = (id: number) =>
		navigate({ to: "/dashboard/ganado/$id", params: { id: String(id) } });

	const resolver = (texto: string) => {
		const valor = texto.trim();
		if (!valor) return;
		const id = idDeCodigoQr(valor);
		if (id) return abrirFicha(id);
		buscar(valor, { onSuccess: (g) => abrirFicha(g.id) });
	};

	// Estable para que el efecto de la cámara no se reinicie en cada render
	const resolverRef = useRef(resolver);
	resolverRef.current = resolver;
	const alLeer = useCallback((leido: string) => {
		setCamaraAbierta(false);
		resolverRef.current(leido);
	}, []);

	return (
		<form
			className="flex flex-col gap-2 sm:flex-row sm:items-end"
			onSubmit={(e) => {
				e.preventDefault();
				resolver(codigo);
				setCodigo("");
			}}
		>
			<div className="flex-1 space-y-1.5 text-left">
				<Label htmlFor="escaner-codigo" className="text-sm font-semibold">
					Buscar por arete, QR o RFID
				</Label>
				<Input
					id="escaner-codigo"
					value={codigo}
					onChange={(e) => setCodigo(e.target.value)}
					placeholder="Escribe o lee el código y pulsa Enter"
					autoComplete="off"
					disabled={isPending}
				/>
			</div>
			<div className="flex gap-2">
				<Button type="submit" variant="outline" disabled={isPending}>
					{isPending ? (
						<Loader2 className="size-4 animate-spin" />
					) : (
						<ScanLine className="size-4" />
					)}
					Abrir ficha
				</Button>
				<Button
					type="button"
					variant="outline"
					disabled={!BarcodeDetector}
					title={
						BarcodeDetector
							? "Escanear código con la cámara"
							: "Escaneo por cámara no disponible en este navegador; usa un lector RFID o escribe el arete"
					}
					onClick={() => setCamaraAbierta(true)}
				>
					<Camera className="size-4" />
					Cámara
				</Button>
			</div>
			<CamaraDialog
				open={camaraAbierta}
				onOpenChange={setCamaraAbierta}
				onCodigo={alLeer}
			/>
		</form>
	);
}
