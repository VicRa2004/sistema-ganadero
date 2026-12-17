import { z } from "zod";
import {
	limitQuerySchema,
	pageQuerySchema,
} from "@/core/shared/infrastructure/libs/paginationSchemas";
import { ROLES_MIEMBRO } from "../../../domain/RolMiembro";

const emailSchema = z
	.string()
	.trim()
	.toLowerCase()
	.pipe(z.email("Debe ser un email válido").max(128));

const rolSchema = z.enum(ROLES_MIEMBRO, "El rol no es válido");

const idSchema = z
	.string()
	.regex(/^\d{1,9}$/, "El ID debe ser un número válido")
	.transform(Number);

export const idParamSchema = z.object({ id: idSchema });

export const listarRanchosQuerySchema = z.object({
	page: pageQuerySchema,
	limit: limitQuerySchema(50),
});

export const crearRanchoSchema = z.object({
	nombre: z.string().trim().min(2, "El nombre es requerido").max(150),
	dueno: z.object({
		nombre: z.string().trim().min(2, "El nombre es requerido").max(255),
		email: emailSchema,
	}),
});

export const cambiarRolSchema = z.object({ rol: rolSchema });

export const invitarSchema = z.object({ email: emailSchema, rol: rolSchema });

export const tokenInvitacionSchema = z.object({
	token: z.string().regex(/^[a-f0-9]{96}$/, "El enlace no es válido"),
});
