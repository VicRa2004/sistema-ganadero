import axios from "axios";
import {
	CABECERA_RANCHO,
	encolar,
	RESPUESTA_ENCOLADA,
} from "@/config/colaOffline";
import { reportarErrorApi } from "@/config/monitoreo";
import { useAuthStore } from "@/modules/auth/store/authStore";

const API_URL = (import.meta.env.VITE_API_URL as string) || "/api";

export const api = axios.create({
	baseURL: API_URL,
	withCredentials: true, // Habilita el envío automático de cookies HTTPOnly
	headers: {
		"Content-Type": "application/json",
	},
});

// Interceptor para inyectar el token y el rancho activo en cada petición
api.interceptors.request.use(
	(config) => {
		// Obtener el accessToken directamente del estado en memoria de Zustand
		const { accessToken: token, organizacionId } = useAuthStore.getState();
		if (token && config.headers) {
			config.headers.Authorization = `Bearer ${token}`;
		}
		// Un reintento o un pendiente offline conserva el rancho con el que se creó
		if (organizacionId !== null && !config.headers.has(CABECERA_RANCHO)) {
			config.headers.set(CABECERA_RANCHO, String(organizacionId));
		}
		return config;
	},
	(error) => {
		return Promise.reject(error);
	},
);

interface FailedRequest {
	resolve: (token: string | null) => void;
	reject: (error: unknown) => void;
}

let isRefreshing = false;
let failedQueue: FailedRequest[] = [];

const processQueue = (error: unknown, token: string | null = null) => {
	for (const promise of failedQueue) {
		if (error) {
			promise.reject(error);
		} else {
			promise.resolve(token);
		}
	}
	failedQueue = [];
};

// Interceptor para manejar respuestas y errores globales (renovación automática de tokens)
api.interceptors.response.use(
	(response) => response,
	async (error) => {
		const originalRequest = error.config;
		// Sin red: las escrituras de campo se guardan y se dan por aceptadas
		if (!error.response && originalRequest && encolar(originalRequest)) {
			return {
				data: RESPUESTA_ENCOLADA,
				status: 202,
				statusText: "Encolado",
				headers: {},
				config: originalRequest,
			};
		}
		reportarErrorApi(error);

		// Ya no es miembro del rancho activo: main.tsx vuelve a cargar sus ranchos
		const { organizacionId, setOrganizacion } = useAuthStore.getState();
		if (
			error.response?.data?.error?.details?.motivo === "RANCHO" &&
			originalRequest.headers?.[CABECERA_RANCHO] === String(organizacionId)
		) {
			setOrganizacion(null);
		}

		// Si falla con 401 y no se ha reintentado aún, y no es login/registro/refresh
		if (
			error.response &&
			error.response.status === 401 &&
			!originalRequest._retry &&
			originalRequest.url &&
			!originalRequest.url.includes("/auth/login") &&
			!originalRequest.url.includes("/auth/2fa/login/") &&
			!originalRequest.url.includes("/auth/register") &&
			!originalRequest.url.includes("/auth/refresh")
		) {
			if (isRefreshing) {
				return new Promise((resolve, reject) => {
					failedQueue.push({ resolve, reject });
				})
					.then((token) => {
						originalRequest.headers.Authorization = `Bearer ${token}`;
						return api(originalRequest);
					})
					.catch((err) => {
						return Promise.reject(err);
					});
			}

			originalRequest._retry = true;
			isRefreshing = true;

			try {
				// Intentar renovar el token llamando al endpoint de refresh
				const { data } = await api.post<{ accessToken: string }>(
					"/auth/refresh",
				);
				const { accessToken } = data;

				// Actualizar el token en el store de Zustand (el interceptor de request lo adjuntará)
				useAuthStore.getState().setAccessToken(accessToken);

				originalRequest.headers.Authorization = `Bearer ${accessToken}`;

				processQueue(null, accessToken);
				return api(originalRequest);
			} catch (refreshError) {
				processQueue(refreshError, null);
				// Si la renovación falla, cerrar sesión; main.tsx redirige a /login al detectar el cambio
				useAuthStore.getState().logout();
				return Promise.reject(refreshError);
			} finally {
				isRefreshing = false;
			}
		}

		return Promise.reject(error);
	},
);
