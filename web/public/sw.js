// Service worker: caché de lectura para el campo. Las escrituras sin red las guarda la app (config/colaOffline.ts).
const CACHE_APP = "ganadero-app-v1";
const CACHE_API = "ganadero-api"; // la app la borra al cerrar sesión (main.tsx)

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
	e.waitUntil(
		caches
			.keys()
			.then((claves) =>
				Promise.all(
					claves
						.filter((c) => c !== CACHE_APP && c !== CACHE_API)
						.map((c) => caches.delete(c)),
				),
			)
			.then(() => self.clients.claim()),
	);
});

const TIMEOUT_RED_MS = 7000;

/** Red primero con límite de espera; sin red o conexión colgada, sirve lo último guardado. */
async function redPrimero(request, cache, clave = request) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), TIMEOUT_RED_MS);
	try {
		const res = await fetch(request, { signal: controller.signal });
		clearTimeout(timer);
		if (res.ok) (await caches.open(cache)).put(clave, res.clone());
		return res;
	} catch (error) {
		clearTimeout(timer);
		const guardada = await caches.match(clave);
		if (guardada) return guardada;
		throw error;
	}
}

self.addEventListener("fetch", (e) => {
	const { request } = e;
	const url = new URL(request.url);
	if (request.method !== "GET" || url.origin !== self.location.origin) return;

	if (request.mode === "navigate") {
		// SPA: cualquier ruta sirve el mismo index.html
		e.respondWith(redPrimero(request, CACHE_APP, "/index.html"));
	} else if (url.pathname.startsWith("/api/")) {
		if (!url.pathname.startsWith("/api/auth/")) {
			// Cada rancho guarda sus respuestas aparte: la misma URL da datos distintos
			const rancho = request.headers.get("X-Organizacion-Id") ?? "";
			url.searchParams.set("__rancho", rancho);
			e.respondWith(redPrimero(request, CACHE_API, url.href));
		}
	} else if (url.pathname.startsWith("/assets/")) {
		// Con hash en el nombre: nunca cambian
		e.respondWith(
			caches.match(request).then((r) => r ?? redPrimero(request, CACHE_APP)),
		);
	} else {
		e.respondWith(redPrimero(request, CACHE_APP));
	}
});
