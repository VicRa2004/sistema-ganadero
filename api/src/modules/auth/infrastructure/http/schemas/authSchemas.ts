import { z } from "zod";

const passwordSchema = z
	.string("La contraseña es requerida")
	.min(12, "La contraseña debe tener al menos 12 caracteres")
	.regex(/[A-Z]/, "La contraseña debe incluir al menos una mayúscula")
	.regex(/[a-z]/, "La contraseña debe incluir al menos una minúscula")
	.regex(/[0-9]/, "La contraseña debe incluir al menos un número")
	.regex(
		/[^A-Za-z0-9]/,
		"La contraseña debe incluir al menos un carácter especial",
	);

export const loginSchema = z.object({
	email: z.email("El email es requerido y debe ser válido"),
	password: z.string().min(1, "La contraseña es requerida"),
});

export const registerSchema = z.object({
	name: z.string().min(2, "El nombre debe tener al menos 2 caracteres"),
	email: z.email("El email es requerido y debe ser válido"),
	password: passwordSchema,
});

export const refreshTokenSchema = z.object({
	refreshToken: z.string().min(1, "El refresh token es requerido"),
});

export const changePasswordSchema = z.object({
	currentPassword: z.string().min(1, "La contraseña actual es requerida"),
	newPassword: passwordSchema,
});

export const updateProfileSchema = z.object({
	name: z.string().trim().min(1, "El nombre es requerido").max(255),
	email: z.email("Debe ser un email válido").max(128),
});

const tokenSchema = z
	.string()
	.regex(/^[a-f0-9]{96}$/, "El enlace no es válido");

export const verificarEmailSchema = z.object({ token: tokenSchema });

export const solicitarRecuperacionSchema = z.object({
	email: z.email("El email es requerido y debe ser válido"),
});

export const restablecerPasswordSchema = z.object({
	token: tokenSchema,
	password: passwordSchema,
});

const tokenDesafioSchema = z
	.string()
	.min(1, "Falta el desafío de inicio de sesión");
const codigoTotpSchema = z
	.string()
	.trim()
	.regex(/^\d{6}$/, "El código debe tener 6 dígitos");

/** Código TOTP (6 dígitos) o de recuperación (XXXXX-XXXXX). */
export const verificarDosFactoresSchema = z.object({
	tokenDesafio: tokenDesafioSchema,
	codigo: z.string().trim().min(6, "El código es requerido").max(20),
});

export const configurarDosFactoresSchema = z.object({
	tokenDesafio: tokenDesafioSchema.optional(),
});

export const activarDosFactoresSchema = z.object({
	tokenDesafio: tokenDesafioSchema.optional(),
	codigo: codigoTotpSchema,
});
