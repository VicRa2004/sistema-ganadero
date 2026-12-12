/**
 * E2E del 2FA TOTP obligatorio para ADMIN y de las sesiones activas contra una BD real
 * (migraciones y seed aplicados). Se omite salvo que se indique E2E_DATABASE_URL.
 */
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import bcrypt from "bcrypt";

const E2E_URL = process.env.E2E_DATABASE_URL;
if (E2E_URL) {
	process.env.DATABASE_URL = E2E_URL;
}
process.env.JWT_SECRET ??= "e2e-secret";

type App = { request: (path: string, init?: RequestInit) => Promise<Response> };
type Prisma = typeof import("@/core/config/prisma").prisma;

describe.skipIf(!E2E_URL)("2FA TOTP y sesiones activas (e2e)", () => {
	let app: App;
	let prisma: Prisma;
	let codigoTotp: (secreto: string) => string;
	const email = `admin-2fa-${Date.now()}@e2e.test`;
	const password = "Clave-Segura-123";
	let userId: number;

	const post = (path: string, body: object, headers: HeadersInit = {}) =>
		app.request(path, {
			method: "POST",
			headers: { "Content-Type": "application/json", ...headers },
			body: JSON.stringify(body),
		});
	const cookieDe = (res: Response) =>
		(res.headers.get("set-cookie") ?? "").split(";")[0] as string;
	const login = async () =>
		(await (await post("/api/auth/login", { email, password })).json()) as {
			requiere2fa?: string;
			tokenDesafio: string;
		};

	beforeAll(async () => {
		({ prisma } = await import("@/core/config/prisma"));
		({ app } = await import("@/core/shared/infrastructure/http/server"));
		const { hotp, base32Decode } = await import(
			"@/modules/auth/infrastructure/service/NodeSegundoFactorService"
		);
		codigoTotp = (secreto) =>
			hotp(base32Decode(secreto), Math.floor(Date.now() / 1000 / 30));
		userId = (
			await prisma.user.create({
				data: {
					email,
					name: "Admin 2FA",
					password: await bcrypt.hash(password, 10),
					roles: { create: { role: { connect: { name: "ADMIN" } } } },
				},
			})
		).id;
	});

	afterAll(async () => {
		if (!prisma || !userId) return;
		await prisma.userRole.deleteMany({ where: { userId } });
		await prisma.user.deleteMany({ where: { id: userId } });
	});

	it("un ADMIN sin 2FA debe configurarlo; luego entra solo con el segundo factor", async () => {
		const primero = await login();
		expect(primero.requiere2fa).toBe("configurar");

		const config = await post("/api/auth/2fa/login/configurar", {
			tokenDesafio: primero.tokenDesafio,
		});
		expect(config.status).toBe(200);
		const { secreto } = (await config.json()) as { secreto: string };

		// En BD solo queda cifrado
		const guardado = await prisma.user.findUnique({ where: { id: userId } });
		expect(guardado?.totpSecreto).not.toContain(secreto);

		const codigo = codigoTotp(secreto);
		const activado = await post("/api/auth/2fa/login/activar", {
			tokenDesafio: primero.tokenDesafio,
			codigo,
		});
		expect(activado.status).toBe(200);
		const cuerpo = (await activado.json()) as {
			codigosRecuperacion: string[];
			accessToken: string;
		};
		expect(cuerpo.codigosRecuperacion).toHaveLength(10);
		expect(cuerpo.accessToken).toBeString();
		const cookieA = cookieDe(activado);

		// Con 2FA activo, la contraseña sola ya no da sesión y no se puede reconfigurar
		const segundo = await login();
		expect(segundo.requiere2fa).toBe("verificar");
		const reconfig = await post("/api/auth/2fa/login/configurar", {
			tokenDesafio: segundo.tokenDesafio,
		});
		expect(reconfig.status).toBe(401);

		// El mismo código TOTP no se puede reutilizar
		const replay = await post("/api/auth/2fa/login/verificar", {
			tokenDesafio: segundo.tokenDesafio,
			codigo,
		});
		expect(replay.status).toBe(401);

		// Un código de recuperación sirve una sola vez
		const recuperacion = cuerpo.codigosRecuperacion[0] as string;
		const conRecuperacion = await post("/api/auth/2fa/login/verificar", {
			tokenDesafio: segundo.tokenDesafio,
			codigo: recuperacion,
		});
		expect(conRecuperacion.status).toBe(200);
		const { accessToken } = (await conRecuperacion.json()) as {
			accessToken: string;
		};
		const cookieB = cookieDe(conRecuperacion);
		const repetido = await post("/api/auth/2fa/login/verificar", {
			tokenDesafio: segundo.tokenDesafio,
			codigo: recuperacion,
		});
		expect(repetido.status).toBe(401);

		// Sesiones activas: las dos, marcando la de este navegador
		const auth = { Authorization: `Bearer ${accessToken}`, Cookie: cookieB };
		const lista = (await (
			await app.request("/api/auth/sesiones", { headers: auth })
		).json()) as { id: number; actual: boolean }[];
		expect(lista).toHaveLength(2);
		expect(lista.filter((s) => s.actual)).toHaveLength(1);

		const otra = lista.find((s) => !s.actual) as { id: number };
		const revocar = (id: number) =>
			app.request(`/api/auth/sesiones/${id}`, {
				method: "DELETE",
				headers: auth,
			});
		expect((await revocar(otra.id)).status).toBe(200);
		expect((await revocar(otra.id)).status).toBe(404);

		// La sesión revocada ya no puede renovar tokens; la actual sí
		const refresh = (cookie: string) =>
			app.request("/api/auth/refresh", {
				method: "POST",
				headers: { Cookie: cookie },
			});
		expect((await refresh(cookieA)).status).toBe(401);
		expect((await refresh(cookieB)).status).toBe(200);
	});
});
