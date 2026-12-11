import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

const listeners = new Set<() => void>();

function getThemeSnapshot(): Theme {
	if (typeof document === "undefined") return "light";
	return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	const mq =
		typeof window !== "undefined" && typeof window.matchMedia === "function"
			? window.matchMedia("(prefers-color-scheme: dark)")
			: null;
	const onSystemChange = (e: MediaQueryListEvent) => {
		try {
			if (localStorage.getItem("theme")) return;
		} catch {
			// ignorar
		}
		document.documentElement.classList.toggle("dark", e.matches);
		for (const l of listeners) l();
	};
	mq?.addEventListener("change", onSystemChange);
	return () => {
		listeners.delete(listener);
		mq?.removeEventListener("change", onSystemChange);
	};
}

/** Cambia el tema solo cuando el usuario lo solicita (respeta prefers-color-scheme hasta entonces). */
export function setThemePreference(next: Theme) {
	document.documentElement.classList.toggle("dark", next === "dark");
	try {
		localStorage.setItem("theme", next);
	} catch {
		// almacenamiento bloqueado: el tema solo dura esta sesión
	}
	for (const listener of listeners) listener();
}

export function useTheme() {
	const theme = useSyncExternalStore(
		subscribe,
		getThemeSnapshot,
		() => "light" as Theme,
	);
	return {
		theme,
		toggleTheme: () => setThemePreference(theme === "dark" ? "light" : "dark"),
	};
}
