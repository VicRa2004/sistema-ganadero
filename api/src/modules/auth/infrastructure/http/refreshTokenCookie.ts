import type { Context } from "hono";
import { setCookie } from "hono/cookie";
import { env } from "@/core/config/env";
import { getClientIp } from "@/core/shared/infrastructure/http/rateLimit";

/**
 * Atributos de la cookie del refresh token. Se usan los mismos al crearla
 * (login, registro, refresh) y al borrarla (logout); si difieren, el
 * navegador no la elimina.
 */
export const REFRESH_COOKIE_NAME = "refreshToken";

export const refreshCookieOptions = {
	httpOnly: true,
	secure: env.isProd,
	sameSite: "Lax",
	path: "/api/auth",
} as const;

export const REFRESH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60; // 7 días en segundos

export function guardarRefreshCookie(c: Context, refreshToken: string): void {
	setCookie(c, REFRESH_COOKIE_NAME, refreshToken, {
		...refreshCookieOptions,
		maxAge: REFRESH_COOKIE_MAX_AGE,
	});
}

/** Navegador e IP de la petición, para identificar la sesión en "sesiones activas". */
export function contextoSesion(c: Context) {
	return { userAgent: c.req.header("User-Agent") ?? null, ip: getClientIp(c) };
}
