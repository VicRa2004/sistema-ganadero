import { useEffect, useState, useSyncExternalStore } from "react";
import { CloudOff, Loader2, RefreshCw, Trash2, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/config/axios";
import {
	descartarPendiente,
	describirPendiente,
	estaSincronizandoCola,
	obtenerPendientesSnapshot,
	sincronizarCola,
	suscribirCola,
} from "@/config/colaOffline";
import { useAuthStore } from "@/modules/auth/store/authStore";
import { cn } from "@/lib/utils";

function useOnlineStatus(): boolean {
	const [online, setOnline] = useState(() =>
		typeof navigator === "undefined" ? true : navigator.onLine,
	);

	useEffect(() => {
		const onOnline = () => setOnline(true);
		const onOffline = () => setOnline(false);
		window.addEventListener("online", onOnline);
		window.addEventListener("offline", onOffline);
		return () => {
			window.removeEventListener("online", onOnline);
			window.removeEventListener("offline", onOffline);
		};
	}, []);

	return online;
}

/** Indicador compacto de conexión y panel para inspeccionar/sincronizar la cola offline. */
export function OfflineStatusButton() {
	const userId = useAuthStore((s) => s.user?.id);
	const online = useOnlineStatus();
	const [open, setOpen] = useState(false);

	const todosPendientes = useSyncExternalStore(
		suscribirCola,
		obtenerPendientesSnapshot,
		() => [],
	);
	const sincronizando = useSyncExternalStore(
		suscribirCola,
		estaSincronizandoCola,
		() => false,
	);

	const pendientes = userId
		? todosPendientes.filter((p) => p.usuarioId === userId)
		: [];

	if (online && pendientes.length === 0) return null;

	return (
		<>
			<Button
				type="button"
				variant="outline"
				size="sm"
				onClick={() => setOpen(true)}
				aria-label={
					!online
						? `Sin conexión (${pendientes.length} pendientes)`
						: `${pendientes.length} registros pendientes por sincronizar`
				}
				className={cn(
					"h-9 gap-1.5 text-xs font-semibold shrink-0",
					!online
						? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
						: "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20",
				)}
			>
				{sincronizando ? (
					<Loader2 className="size-3.5 animate-spin" />
				) : !online ? (
					<CloudOff className="size-3.5" />
				) : (
					<RefreshCw className="size-3.5" />
				)}
				<span className="hidden sm:inline">
					{!online ? "Sin conexión" : "Pendientes"}
				</span>
				{pendientes.length > 0 && (
					<span className="rounded-full bg-current/15 px-1.5 py-0.5 text-[10px] leading-none tabular-nums">
						{pendientes.length}
					</span>
				)}
			</Button>

			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle className="flex items-center gap-2">
							{online ? (
								<Wifi className="size-4 text-emerald-600" />
							) : (
								<CloudOff className="size-4 text-amber-600" />
							)}
							{online ? "Conexión restablecida" : "Modo sin conexión"}
						</DialogTitle>
						<DialogDescription>
							{online
								? "Puedes sincronizar los registros guardados en este dispositivo."
								: "Los pesajes, traslados y tratamientos se guardarán aquí hasta recuperar la señal."}
						</DialogDescription>
					</DialogHeader>

					{pendientes.length === 0 ? (
						<p className="text-sm text-muted-foreground py-4 text-center">
							No hay registros pendientes por enviar.
						</p>
					) : (
						<ul className="divide-y divide-border rounded-lg border border-border max-h-64 overflow-y-auto">
							{pendientes.map((item) => (
								<li
									key={item.id}
									className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm"
								>
									<div className="min-w-0 text-left">
										<p className="font-medium truncate">
											{describirPendiente(item)}
										</p>
										<p className="text-xs text-muted-foreground truncate">
											{item.creadoEn
												? new Date(item.creadoEn).toLocaleString()
												: item.url}
										</p>
									</div>
									<Button
										type="button"
										variant="ghost"
										size="icon"
										aria-label="Descartar registro pendiente"
										className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
										onClick={() => descartarPendiente(item.id)}
									>
										<Trash2 className="size-4" />
									</Button>
								</li>
							))}
						</ul>
					)}

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => setOpen(false)}
						>
							Cerrar
						</Button>
						{pendientes.length > 0 && (
							<Button
								type="button"
								disabled={!online || sincronizando}
								onClick={() => void sincronizarCola(api)}
								className="gap-1.5"
							>
								{sincronizando ? (
									<Loader2 className="size-4 animate-spin" />
								) : (
									<RefreshCw className="size-4" />
								)}
								Sincronizar ahora
							</Button>
						)}
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}
