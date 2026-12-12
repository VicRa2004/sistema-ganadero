import { z } from "zod";

const JWT_SECRET_MIN_LENGTH = 32;

/** Valores de ejemplo de los `.env.example`; nunca deben usarse en producción. */
const JWT_SECRET_PLACEHOLDER = /supersecret|cambiar|change[_-]?me|dev_local/i;

export const EnvSchema = z
	.object({
		PORT: z.coerce.number("El puerto debe ser un numero").default(3000),
		// Interfaz donde escucha el servidor. 0.0.0.0 para contenedores; 127.0.0.1 para solo local.
		HOST: z.string().min(1).default("0.0.0.0"),
		// "production" es un alias de "prod": se normaliza para tener un único valor
		NODE_ENV: z
			.enum(["dev", "prod", "production", "test"])
			.default("dev")
			.transform((value) => (value === "production" ? "prod" : value)),
		DATABASE_URL: z.string().url("DATABASE_URL debe ser una URL valida"),
		JWT_SECRET: z.string().min(1, "JWT_SECRET es obligatorio"),
		// Clave AES-256 (64 caracteres hex) para cifrar los secretos TOTP. Obligatoria en producción.
		TOTP_ENCRYPTION_KEY: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z
				.string()
				.regex(
					/^[0-9a-fA-F]{64}$/,
					"TOTP_ENCRYPTION_KEY debe ser 64 caracteres hex (openssl rand -hex 32)",
				)
				.optional(),
		),
		// Orígenes permitidos para CORS, separados por comas. Vacío = solo mismo origen.
		CORS_ORIGINS: z
			.string()
			.default("")
			.transform((value) =>
				value
					.split(",")
					.map((origin) => origin.trim())
					.filter(Boolean),
			),
		// Tamaño máximo (en bytes) por imagen subida. Por defecto 5 MB.
		UPLOAD_MAX_SIZE: z.coerce
			.number("UPLOAD_MAX_SIZE debe ser un numero")
			.int()
			.positive()
			.default(5 * 1024 * 1024),
		// Tamaño máximo (en bytes) de las peticiones que no son multipart (JSON). Por defecto 100 KB.
		BODY_MAX_SIZE: z.coerce
			.number("BODY_MAX_SIZE debe ser un numero")
			.int()
			.positive()
			.default(100 * 1024),
		// Nivel mínimo de logs. Por defecto "debug" fuera de producción y "info" en producción.
		LOG_LEVEL: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z.enum(["debug", "info", "warn", "error"]).optional(),
		),
		// Exponer Swagger (/api-docs). Por defecto solo fuera de producción.
		ENABLE_API_DOCS: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z
				.enum(["true", "false"])
				.optional()
				.transform((value) =>
					value === undefined ? undefined : value === "true",
				),
		),
		// Registro público (POST /api/auth/register). Por defecto cerrado: los usuarios los crea un admin.
		ALLOW_PUBLIC_REGISTER: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z
				.enum(["true", "false"])
				.default("false")
				.transform((value) => value === "true"),
		),
		// Dónde se guardan las imágenes subidas: disco local o un bucket compatible con S3 (S3, R2, MinIO)
		STORAGE_DRIVER: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z.enum(["local", "s3"]).default("local"),
		),
		S3_BUCKET: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z.string().min(1).optional(),
		),
		S3_ENDPOINT: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z.string().url().optional(),
		),
		S3_REGION: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z.string().min(1).optional(),
		),
		S3_ACCESS_KEY_ID: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z.string().min(1).optional(),
		),
		S3_SECRET_ACCESS_KEY: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z.string().min(1).optional(),
		),
		// Base pública (CDN) para servir las imágenes; si falta, se usan URL firmadas
		S3_PUBLIC_URL: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z.string().url().optional(),
		),
		// Leer la IP real desde X-Forwarded-For (activar solo detrás de un proxy de confianza)
		TRUST_PROXY: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z
				.enum(["true", "false"])
				.default("false")
				.transform((value) => value === "true"),
		),
		// URL pública de la web, para los enlaces de los correos
		APP_URL: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z
				.string()
				.url("APP_URL debe ser una URL valida")
				.default("http://localhost:5173"),
		),
		// Correo saliente; sin SMTP_HOST los correos solo se escriben en el log
		SMTP_HOST: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z.string().optional(),
		),
		SMTP_PORT: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z.coerce.number().int().positive().default(587),
		),
		SMTP_USER: z.string().optional(),
		SMTP_PASS: z.string().optional(),
		SMTP_FROM: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z.string().default("Sistema Ganadero <no-reply@localhost>"),
		),
		// Sentry o GlitchTip; sin él, no se envían errores.
		SENTRY_DSN: z.preprocess(
			(v) => (v === "" ? undefined : v),
			z.string().url("SENTRY_DSN debe ser una URL valida").optional(),
		),
	})
	.superRefine((value, ctx) => {
		if (value.STORAGE_DRIVER === "s3") {
			for (const campo of [
				"S3_BUCKET",
				"S3_ACCESS_KEY_ID",
				"S3_SECRET_ACCESS_KEY",
			] as const) {
				if (!value[campo]) {
					ctx.addIssue({
						code: "custom",
						path: [campo],
						message: `${campo} es obligatorio con STORAGE_DRIVER=s3`,
					});
				}
			}
		}

		// En tests se permiten secretos cortos para no ensuciar los fixtures
		if (value.NODE_ENV === "test") return;

		if (value.JWT_SECRET.length < JWT_SECRET_MIN_LENGTH) {
			ctx.addIssue({
				code: "custom",
				path: ["JWT_SECRET"],
				message: `JWT_SECRET debe tener al menos ${JWT_SECRET_MIN_LENGTH} caracteres (genera uno con: openssl rand -base64 48)`,
			});
		}

		if (value.NODE_ENV === "prod" && !value.TOTP_ENCRYPTION_KEY) {
			ctx.addIssue({
				code: "custom",
				path: ["TOTP_ENCRYPTION_KEY"],
				message:
					"TOTP_ENCRYPTION_KEY es obligatoria en producción (genera una con: openssl rand -hex 32)",
			});
		}

		if (
			value.NODE_ENV === "prod" &&
			JWT_SECRET_PLACEHOLDER.test(value.JWT_SECRET)
		) {
			ctx.addIssue({
				code: "custom",
				path: ["JWT_SECRET"],
				message:
					"JWT_SECRET usa un valor de ejemplo; define un secreto aleatorio propio en producción",
			});
		}
	})
	.transform((value) => ({
		...value,
		isProd: value.NODE_ENV === "prod",
		LOG_LEVEL:
			value.LOG_LEVEL ?? (value.NODE_ENV === "prod" ? "info" : "debug"),
	}));

const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

const envPrev = {
	PORT: process.env.PORT,
	HOST: process.env.HOST,
	NODE_ENV: process.env.NODE_ENV,
	DATABASE_URL: process.env.DATABASE_URL,
	JWT_SECRET: process.env.JWT_SECRET,
	TOTP_ENCRYPTION_KEY: emptyToUndefined(process.env.TOTP_ENCRYPTION_KEY),
	CORS_ORIGINS: process.env.CORS_ORIGINS,
	UPLOAD_MAX_SIZE: process.env.UPLOAD_MAX_SIZE,
	TRUST_PROXY: process.env.TRUST_PROXY,
	BODY_MAX_SIZE: process.env.BODY_MAX_SIZE,
	ENABLE_API_DOCS: emptyToUndefined(process.env.ENABLE_API_DOCS),
	ALLOW_PUBLIC_REGISTER: emptyToUndefined(process.env.ALLOW_PUBLIC_REGISTER),
	LOG_LEVEL: emptyToUndefined(process.env.LOG_LEVEL),
	STORAGE_DRIVER: emptyToUndefined(process.env.STORAGE_DRIVER),
	S3_BUCKET: emptyToUndefined(process.env.S3_BUCKET),
	S3_ENDPOINT: emptyToUndefined(process.env.S3_ENDPOINT),
	S3_REGION: emptyToUndefined(process.env.S3_REGION),
	S3_ACCESS_KEY_ID: emptyToUndefined(process.env.S3_ACCESS_KEY_ID),
	S3_SECRET_ACCESS_KEY: emptyToUndefined(process.env.S3_SECRET_ACCESS_KEY),
	S3_PUBLIC_URL: emptyToUndefined(process.env.S3_PUBLIC_URL),
	SENTRY_DSN: emptyToUndefined(process.env.SENTRY_DSN),
	APP_URL: emptyToUndefined(process.env.APP_URL),
	SMTP_HOST: emptyToUndefined(process.env.SMTP_HOST),
	SMTP_PORT: emptyToUndefined(process.env.SMTP_PORT),
	SMTP_USER: emptyToUndefined(process.env.SMTP_USER),
	SMTP_PASS: emptyToUndefined(process.env.SMTP_PASS),
	SMTP_FROM: emptyToUndefined(process.env.SMTP_FROM),
};

export const env = EnvSchema.parse(envPrev);
