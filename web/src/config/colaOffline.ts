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

interface Pendiente {
	id: string;
	usuarioId: number;
	method: string;
	url: string;
	data: unknown;
}

const leer = (): Pendiente[] => {
	try {
		return JSON.parse(localStorage.getItem(CLAVE) ?? "[]");
	} catch {
		return [];
	}
};
const guardar = (cola: Pendiente[]) =>
	localStorage.setItem(CLAVE, JSON.stringify(cola));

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
	const usuarioId = useAuthStore.getState().user?.id;
	if (config._sinCola || !usuarioId || !esEncolable(config)) return false;
	guardar([
		...leer(),
		{
			id: `${Date.now()}-${Math.random()}`,
			usuarioId,
			method: "post",
			url: config.url as string,
			data: JSON.parse(config.data as string),
		},
	]);
	toast.info("Sin conexión: se enviará al recuperar la señal.");
	return true;
}

let sincronizando = false;

/** Envía en orden lo pendiente del usuario actual; se detiene si sigue sin red. */
export async function sincronizarCola(api: AxiosInstance): Promise<void> {
	const { user, accessToken } = useAuthStore.getState();
	if (sincronizando || !user || !accessToken) return;
	sincronizando = true;
	let enviados = 0;
	let rechazados = 0;
	try {
		for (const p of leer().filter((p) => p.usuarioId === user.id)) {
			try {
				await api.request({
					method: p.method,
					url: p.url,
					data: p.data,
					_sinCola: true,
				} as AxiosRequestConfig);
				enviados++;
			} catch (e) {
				const status = isAxiosError(e) ? e.response?.status : undefined;
				// Sin respuesta (sin red) o sesión caída: se reintenta más tarde
				if (!status || status === 401) break;
				rechazados++; // El servidor la rechazó (validación, 5xx): no tiene sentido reintentar sin fin
			}
			guardar(leer().filter((x) => x.id !== p.id));
		}
	} finally {
		sincronizando = false;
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
