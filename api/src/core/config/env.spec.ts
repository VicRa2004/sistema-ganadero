import { describe, expect, it } from "bun:test";
import { EnvSchema } from "./env";

const base = {
	DATABASE_URL: "postgresql://u:p@localhost:5432/db",
	TOTP_ENCRYPTION_KEY: "a".repeat(64),
};
const SECRETO_VALIDO = "k9Zr2vQe7LpXw4TnB8cYd1HsFg6JmUa3";

describe("EnvSchema · JWT_SECRET", () => {
	it("acepta un secreto aleatorio de 32 o más caracteres", () => {
		const result = EnvSchema.safeParse({
			...base,
			NODE_ENV: "prod",
			JWT_SECRET: SECRETO_VALIDO,
		});
		expect(result.success).toBe(true);
	});

	it("rechaza secretos de menos de 32 caracteres en dev y prod", () => {
		for (const NODE_ENV of ["dev", "prod", "production"]) {
			const result = EnvSchema.safeParse({
				...base,
				NODE_ENV,
				JWT_SECRET: "corto",
			});
			expect(result.success).toBe(false);
		}
	});

	it("rechaza en producción los valores de ejemplo de .env.example", () => {
		const ejemplos = [
			"supersecret_production_key_change_me",
			"CAMBIAR_genera_un_secreto_aleatorio_con_openssl_rand_base64_48",
			"dev_local_secret_solo_para_desarrollo_cambialo_01",
		];
		for (const JWT_SECRET of ejemplos) {
			for (const NODE_ENV of ["prod", "production"]) {
				expect(
					EnvSchema.safeParse({ ...base, NODE_ENV, JWT_SECRET }).success,
				).toBe(false);
			}
		}
	});

	it("permite el valor de ejemplo en desarrollo", () => {
		const result = EnvSchema.safeParse({
			...base,
			NODE_ENV: "dev",
			JWT_SECRET: "dev_local_secret_solo_para_desarrollo_cambialo_01",
		});
		expect(result.success).toBe(true);
	});

	it("permite secretos cortos en tests", () => {
		const result = EnvSchema.safeParse({
			...base,
			NODE_ENV: "test",
			JWT_SECRET: "x",
		});
		expect(result.success).toBe(true);
	});
});

describe("EnvSchema · NODE_ENV", () => {
	it("normaliza production a prod y expone isProd", () => {
		for (const NODE_ENV of ["prod", "production"]) {
			const result = EnvSchema.parse({
				...base,
				NODE_ENV,
				JWT_SECRET: SECRETO_VALIDO,
			});
			expect(result.NODE_ENV).toBe("prod");
			expect(result.isProd).toBe(true);
		}
	});

	it("isProd es falso en dev y test", () => {
		for (const NODE_ENV of ["dev", "test"]) {
			const result = EnvSchema.parse({
				...base,
				NODE_ENV,
				JWT_SECRET: SECRETO_VALIDO,
			});
			expect(result.isProd).toBe(false);
		}
	});
});

describe("EnvSchema · LOG_LEVEL", () => {
	const parse = (extra: Record<string, string>) =>
		EnvSchema.parse({ ...base, JWT_SECRET: SECRETO_VALIDO, ...extra });

	it("usa debug en dev e info en producción por defecto", () => {
		expect(parse({ NODE_ENV: "dev" }).LOG_LEVEL).toBe("debug");
		expect(parse({ NODE_ENV: "prod" }).LOG_LEVEL).toBe("info");
	});

	it("respeta el valor explícito y rechaza niveles desconocidos", () => {
		expect(parse({ LOG_LEVEL: "warn" }).LOG_LEVEL).toBe("warn");
		expect(
			EnvSchema.safeParse({
				...base,
				JWT_SECRET: SECRETO_VALIDO,
				LOG_LEVEL: "x",
			}).success,
		).toBe(false);
	});
});

describe("EnvSchema · SENTRY_DSN", () => {
	it("es opcional y normaliza cadena vacía a undefined", () => {
		const omitido = EnvSchema.parse({
			...base,
			JWT_SECRET: SECRETO_VALIDO,
		});
		const vacio = EnvSchema.parse({
			...base,
			JWT_SECRET: SECRETO_VALIDO,
			SENTRY_DSN: "",
		});

		expect(omitido.SENTRY_DSN).toBeUndefined();
		expect(vacio.SENTRY_DSN).toBeUndefined();
	});

	it("acepta una URL válida y rechaza valores inválidos", () => {
		const valido = EnvSchema.safeParse({
			...base,
			JWT_SECRET: SECRETO_VALIDO,
			SENTRY_DSN: "https://clave@glitchtip.ejemplo.com/1",
		});
		const invalido = EnvSchema.safeParse({
			...base,
			JWT_SECRET: SECRETO_VALIDO,
			SENTRY_DSN: "no-es-url",
		});

		expect(valido.success).toBe(true);
		expect(invalido.success).toBe(false);
	});
});

describe("EnvSchema · valores vacíos de .env.example", () => {
	it("acepta cadenas vacías en variables opcionales sin fallar", () => {
		const result = EnvSchema.safeParse({
			...base,
			JWT_SECRET: SECRETO_VALIDO,
			LOG_LEVEL: "",
			ENABLE_API_DOCS: "",
			ALLOW_PUBLIC_REGISTER: "",
			STORAGE_DRIVER: "",
			S3_BUCKET: "",
			S3_ENDPOINT: "",
			S3_REGION: "",
			S3_PUBLIC_URL: "",
			SMTP_HOST: "",
			SMTP_PORT: "",
			SMTP_SECURE: "",
			APP_URL: "",
		});

		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.STORAGE_DRIVER).toBe("local");
			expect(result.data.S3_REGION).toBeUndefined();
			expect(result.data.ENABLE_API_DOCS).toBeUndefined();
			expect(result.data.ALLOW_PUBLIC_REGISTER).toBe(false);
			expect(result.data.SMTP_PORT).toBe(587);
			expect(result.data.APP_URL).toBe("http://localhost:5173");
		}
	});
});

describe("EnvSchema · TOTP_ENCRYPTION_KEY", () => {
	it("es obligatoria en producción y opcional en dev", () => {
		const sinClave = { ...base, TOTP_ENCRYPTION_KEY: undefined };
		const prod = { ...sinClave, NODE_ENV: "prod", JWT_SECRET: SECRETO_VALIDO };
		expect(EnvSchema.safeParse(prod).success).toBe(false);
		expect(EnvSchema.safeParse({ ...prod, NODE_ENV: "dev" }).success).toBe(
			true,
		);
	});

	it("rechaza claves que no son 32 bytes en hex", () => {
		const result = EnvSchema.safeParse({
			...base,
			JWT_SECRET: SECRETO_VALIDO,
			TOTP_ENCRYPTION_KEY: "corta",
		});
		expect(result.success).toBe(false);
	});
});
