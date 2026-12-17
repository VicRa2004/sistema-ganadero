import {
	type AxiosInstance,
	type AxiosRequestConfig,
	isAxiosError,
} from "axios";
import { toast } from "sonner";
import { queryClient } from "@/config/query";
import { useAuthStore } from "@/modules/auth/store/authStore";

/** Escrituras de campo que se guardan sin señal y se envían al recuperarla. */
const ENCOLABLES =
	/^\/?(ganado\/\d+\/(pesajes|traslados)|tratamientos-medicos(\/aplicacion)?)$/;

const CLAVE = "cola-offline";

/** Rancho de cada petición; la API lo valida contra la membresía. */
export const CABECERA_RANCHO = "X-Organizacion-Id";

export const RESPUESTA_ENCOLADA = { __encoladoOffline: true } as const;

export function esRespuestaEncolada(data: unknown): boolean {
	return (
		typeof data === "object" &&
		data !== null &&
		"__encoladoOffline" in data &&
		(data as { __encoladoOffline?: unknown }).__encoladoOffline === true
	);
}

export interface PendienteOffline {
	id: string;
	usuarioId: number;
	/** Rancho en el que se registró. Falta en lo guardado antes de existir los ranchos. */
	organizacionId?: number;
	method: string;
	url: string;
	data: unknown;
	creadoEn?: string;
}

const listeners = new Set<() => void>();
let snapshotCache: PendienteOffline[] = [];

const leerRaw = (): PendienteOffline[] => {
	try {
		return JSON.parse(localStorage.getItem(CLAVE) ?? "[]");
	} catch {
		return [];
	}
};

const notificar = () => {
	snapshotCache = leerRaw();
	for (const listener of listeners) listener();
};

const guardar = (cola: PendienteOffline[]) => {
	localStorage.setItem(CLAVE, JSON.stringify(cola));
	notificar();
};

export function suscribirCola(listener: () => void): () => void {
	listeners.add(listener);
	const onStorage = (e: StorageEvent) => {
		if (e.key === CLAVE) notificar();
	};
	if (typeof window !== "undefined") {
		window.addEventListener("storage", onStorage);
	}
	return () => {
		listeners.delete(listener);
		if (typeof window !== "undefined") {
			window.removeEventListener("storage", onStorage);
		}
	};
}

export function obtenerPendientesSnapshot(): PendienteOffline[] {
	const raw = localStorage.getItem(CLAVE) ?? "[]";
	if (JSON.stringify(snapshotCache) !== raw) {
		snapshotCache = leerRaw();
	}
	return snapshotCache;
}

export function descartarPendiente(id: string): void {
	guardar(leerRaw().filter((x) => x.id !== id));
}

export function describirPendiente(p: PendienteOffline): string {
	if (/ganado\/\d+\/pesajes$/.test(p.url)) {
		const peso = (p.data as { peso?: number } | null)?.peso;
		return peso !== undefined ? `Pesaje (${peso} kg)` : "Registro de pesaje";
	}
	if (/ganado\/\d+\/traslados$/.test(p.url)) {
		return "Traslado de ganado";
	}
	if (/tratamientos-medicos\/aplicacion$/.test(p.url)) {
		return "Aplicación de dosis diaria";
	}
	if (/tratamientos-medicos$/.test(p.url)) {
		return "Nuevo tratamiento médico";
	}
	return p.url;
}

export function esEncolable(config: AxiosRequestConfig): boolean {
	return (
		config.method?.toLowerCase() === "post" &&
		typeof config.url === "string" &&
		ENCOLABLES.test(config.url) &&
		typeof config.data === "string" // JSON; los multipart no se encolan
	);
}

/** Guarda la petición fallida por red. Devuelve false si no aplica. */
export function encolar(
	config: AxiosRequestConfig & { _sinCola?: boolean },
): boolean {
	const { user, organizacionId } = useAuthStore.getState();
	const usuarioId = user?.id;
	const rancho = Number(config.headers?.[CABECERA_RANCHO] ?? organizacionId);
	if (config._sinCola || !usuarioId || !rancho || !esEncolable(config)) {
		return false;
	}
	guardar([
		...leerRaw(),
		{
			id: `${Date.now()}-${Math.random()}`,
			usuarioId,
			organizacionId: rancho,
			method: "post",
			url: config.url as string,
			data: JSON.parse(config.data as string),
			creadoEn: new Date().toISOString(),
		},
	]);
	toast.info("Sin conexión: se enviará al recuperar la señal.");
	return true;
}

let sincronizando = false;

export function estaSincronizandoCola(): boolean {
	return sincronizando;
}

/** Envía en orden lo pendiente del usuario actual; conserva errores transitorios (red, 401, 408, 429, 5xx). */
export async function sincronizarCola(api: AxiosInstance): Promise<void> {
	const { user, accessToken } = useAuthStore.getState();
	if (sincronizando || !user || !accessToken) return;
	sincronizando = true;
	notificar();
	let enviados = 0;
	let rechazados = 0;
	try {
		for (const p of leerRaw().filter((p) => p.usuarioId === user.id)) {
			try {
				await api.request({
					method: p.method,
					url: p.url,
					data: p.data,
					// El rancho que la migración creó para cada cuenta lleva su mismo id
					headers: {
						[CABECERA_RANCHO]: String(p.organizacionId ?? p.usuarioId),
					},
					_sinCola: true,
				} as AxiosRequestConfig);
				enviados++;
			} catch (e) {
				const status = isAxiosError(e) ? e.response?.status : undefined;
				// Sin red, sesión caída o fallo transitorio del servidor: conservar y reintentar después
				if (
					!status ||
					status === 401 ||
					status === 408 ||
					status === 429 ||
					status >= 500
				) {
					break;
				}
				rechazados++; // Rechazo definitivo de validación/negocio (4xx)
			}
			guardar(leerRaw().filter((x) => x.id !== p.id));
		}
	} finally {
		sincronizando = false;
		notificar();
	}
	if (enviados > 0) {
		toast.success(`Se enviaron ${enviados} registros guardados sin conexión.`);
		queryClient.invalidateQueries();
	}
	if (rechazados > 0) {
		toast.error(
			`${rechazados} registros guardados sin conexión fueron rechazados.`,
		);
	}
}
