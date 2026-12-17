import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { api } from "@/config/axios";
import { sincronizarCola } from "@/config/colaOffline";
import { queryClient } from "@/config/query";
import { iniciarMonitoreo } from "@/config/monitoreo";
import { NotFound, RouteError } from "@/components/RouteError";
import { useTheme } from "@/lib/useTheme";
import { useAuthStore } from "@/modules/auth/store/authStore";
import { restoreSession } from "@/modules/auth/services/restoreSession";
import {
	asegurarRancho,
	CACHE_API,
	olvidarDatosDelRancho,
} from "@/modules/organizacion/services/ranchoActivo";
import "./index.css";

// Importar el árbol de rutas auto-generado por el compilador de TanStack Router
import { routeTree } from "./routeTree.gen";

iniciarMonitoreo();

const router = createRouter({
	routeTree,
	defaultErrorComponent: RouteError,
	defaultNotFoundComponent: NotFound,
	context: {
		queryClient,
		auth: {
			get isAuthenticated() {
				return !!useAuthStore.getState().accessToken;
			},
			get accessToken() {
				return useAuthStore.getState().accessToken;
			},
			get user() {
				return useAuthStore.getState().user;
			},
		},
	},
});

// Al perder el access token (refresh fallido, logout) se limpia la caché y se va a /login
useAuthStore.subscribe((state, prev) => {
	if (prev.accessToken && !state.accessToken) {
		queryClient.clear();
		router.navigate({ to: "/login" });
		// La caché de lectura offline guarda datos del usuario: no se deja en el dispositivo
		if (!state.user) window.caches?.delete(CACHE_API);
	}
	if ((!prev.accessToken || !prev.user) && state.accessToken && state.user) {
		sincronizarCola(api);
	}
	// Cambio de rancho, o pérdida del acceso (null): fuera los datos del anterior
	if (
		state.accessToken &&
		prev.organizacionId !== null &&
		state.organizacionId !== prev.organizacionId
	) {
		olvidarDatosDelRancho(queryClient);
		router.navigate({ to: "/dashboard" });
		if (state.organizacionId === null) asegurarRancho(queryClient, true);
	}
});

window.addEventListener("online", () => sincronizarCola(api));
if (import.meta.env.PROD && "serviceWorker" in navigator) {
	navigator.serviceWorker.register("/sw.js");
}

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}

// Para que el Router y Toaster reaccionen dinámicamente a cambios de estado
function App() {
	const auth = useAuthStore();
	const { theme } = useTheme();
	return (
		<>
			<RouterProvider
				router={router}
				context={{
					auth: {
						isAuthenticated: !!auth.accessToken,
						accessToken: auth.accessToken,
						user: auth.user,
					},
				}}
			/>
			<Toaster richColors closeButton theme={theme} />
		</>
	);
}

const rootElement = document.getElementById("root");
if (rootElement && !rootElement.innerHTML) {
	const root = createRoot(rootElement);
	// Se espera a recuperar el access token para que los guards de ruta
	// no redirijan a /login a un usuario con sesión válida
	restoreSession().finally(() => {
		root.render(
			<StrictMode>
				<ErrorBoundary>
					<QueryClientProvider client={queryClient}>
						<App />
					</QueryClientProvider>
				</ErrorBoundary>
			</StrictMode>,
		);
	});
}
