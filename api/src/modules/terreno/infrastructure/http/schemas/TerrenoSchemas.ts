import { z } from "zod";
import {
	limitQuerySchema,
	pageQuerySchema,
} from "@/core/shared/infrastructure/libs/paginationSchemas";

const punto = z.tuple([
	z.number().min(-180).max(180),
	z.number().min(-90).max(90),
]);

// Llega como texto JSON en el multipart; "null" lo borra
export const poligonoSchema = z.preprocess(
	(val) => {
		if (typeof val !== "string" || val === "") return val || undefined;
		try {
			return JSON.parse(val);
		} catch {
			return val;
		}
	},
	z
		.object({
			type: z.literal("Polygon"),
			coordinates: z
				.array(
					z
						.array(punto)
						.min(4, "Un polígono necesita al menos 3 vértices")
						.max(1000)
						.refine(
							(a) => a[0]?.[0] === a.at(-1)?.[0] && a[0]?.[1] === a.at(-1)?.[1],
							"El polígono debe estar cerrado",
						),
				)
				.min(1)
				.max(20),
		})
		.nullable()
		.optional(),
);

export const createTerrenoSchema = z.object({
	nombre: z
		.string()
		.min(1, "El nombre es requerido")
		.max(150, "El nombre no puede exceder los 150 caracteres"),
	ubicacion: z
		.string()
		.min(1, "La ubicación es requerida")
		.max(255, "La ubicación no puede exceder los 255 caracteres"),
	extensionHectareas: z.preprocess(
		(val) => (val === "" || val === undefined ? undefined : Number(val)),
		z.number().positive("La extensión debe ser un número positivo"),
	),
	capacidadMaxima: z.preprocess(
		(val) => (val === "" || val === undefined ? undefined : Number(val)),
		z
			.number()
			.int("La capacidad máxima debe ser un número entero")
			.positive("La capacidad máxima debe ser un número positivo"),
	),
	imagenTerreno: z
		.custom<File>((val) => val instanceof File, "Debe ser un archivo válido")
		.optional()
		.nullable(),
	poligono: poligonoSchema,
});

export const updateTerrenoSchema = z.object({
	nombre: z
		.string()
		.min(1, "El nombre no puede estar vacío")
		.max(150, "El nombre no puede exceder los 150 caracteres")
		.optional(),
	ubicacion: z
		.string()
		.min(1, "La ubicación no puede estar vacía")
		.max(255, "La ubicación no puede exceder los 255 caracteres")
		.optional(),
	extensionHectareas: z
		.preprocess(
			(val) => (val === "" || val === undefined ? undefined : Number(val)),
			z.number().positive("La extensión debe ser un número positivo"),
		)
		.optional(),
	capacidadMaxima: z
		.preprocess(
			(val) => (val === "" || val === undefined ? undefined : Number(val)),
			z
				.number()
				.int("La capacidad máxima debe ser un número entero")
				.positive("La capacidad máxima debe ser un número positivo"),
		)
		.optional(),
	imagenTerreno: z
		.union([
			z.custom<File>(
				(val) => val instanceof File,
				"Debe ser un archivo válido",
			),
			z.string(),
		])
		.optional()
		.nullable(),
	poligono: poligonoSchema,
});

export const terrenoIdSchema = z.object({
	id: z
		.string()
		.regex(/^\d+$/, "El ID debe ser un número válido")
		.transform(Number),
});

export const listarTerrenosQuerySchema = z.object({
	page: pageQuerySchema,
	limit: limitQuerySchema(),
	nombre: z.string().optional(),
});
