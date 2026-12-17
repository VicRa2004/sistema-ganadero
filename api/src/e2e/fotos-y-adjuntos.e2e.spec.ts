/**
 * E2E contra una BD real (migraciones aplicadas y `bun prisma/seed.ts` ejecutado).
 * Se omite salvo que se indique E2E_DATABASE_URL (ver aislamiento-usuarios.e2e.spec.ts).
 */
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import path from "node:path";
import jwt from "jsonwebtoken";
import { borrarUsuariosYRanchos, crearRancho } from "./rancho";
import sharp from "sharp";

const E2E_URL = process.env.E2E_DATABASE_URL;
if (E2E_URL) {
	process.env.DATABASE_URL = E2E_URL;
}
process.env.JWT_SECRET ??= "e2e-secret";

type App = { request: (path: string, init?: RequestInit) => Promise<Response> };
type Prisma = typeof import("@/core/config/prisma").prisma;
type Archivo = { id: number; ruta: string; nombre?: string; fecha: string };

describe.skipIf(!E2E_URL)("Fotos de ganado y adjuntos (e2e)", () => {
	let app: App;
	let prisma: Prisma;
	const sufijo = Date.now();
	const usuarios: Record<
		string,
		{ id: number; token: string; organizacionId?: number }
	> = {};
	let ganadoId: number;
	let tratamientoId: number;
	let png: File;
	const pdf = new File(["%PDF-1.4 receta"], "receta.pdf", {
		type: "application/pdf",
	});

	const call = (clave: string, method: string, ruta: string, body?: FormData) =>
		app.request(ruta, {
			method,
			headers: { Authorization: `Bearer ${usuarios[clave]?.token}` },
			body,
		});
	const form = (campo: string, file: File) => {
		const f = new FormData();
		f.append(campo, file);
		return f;
	};
	const existe = (ruta: string) =>
		Bun.file(path.join(process.cwd(), ruta)).exists();

	beforeAll(async () => {
		({ prisma } = await import("@/core/config/prisma"));
		({ app } = await import("@/core/shared/infrastructure/http/server"));
		const buffer = await sharp({
			create: { width: 8, height: 8, channels: 3, background: "green" },
		})
			.png()
			.toBuffer();
		png = new File([new Uint8Array(buffer)], "foto.png", { type: "image/png" });

		for (const clave of ["a", "b"]) {
			const user = await prisma.user.create({
				data: {
					email: `${clave}-fotos-${sufijo}@e2e.test`,
					name: clave,
					password: "x",
					roles: { create: { role: { connect: { name: "USER" } } } },
				},
			});
			const token = jwt.sign(
				{ id: user.id, email: user.email, role: "USER" },
				process.env.JWT_SECRET as string,
				{ expiresIn: "15m" },
			);
			const organizacionId = await crearRancho(prisma, user.id);
			usuarios[clave] = { id: user.id, token, organizacionId };
		}
		const usuarioId = usuarios.a?.id as number;
		const terreno = await prisma.terreno.create({
			data: {
				nombre: "T",
				ubicacion: "x",
				extensionHectareas: 1,
				capacidadMaxima: 10,
				usuarioId,
				organizacionId: usuarios.a?.organizacionId as number,
			},
		});
		const propietario = await prisma.propietario.create({
			data: {
				nombre: "P",
				usuarioId,
				organizacionId: usuarios.a?.organizacionId as number,
			},
		});
		const raza =
			(await prisma.raza.findFirst()) ??
			(await prisma.raza.create({ data: { nombre: `R-${sufijo}` } }));
		const insumo = await prisma.insumo.create({
			data: {
				nombre: "Med",
				tipo: "MEDICAMENTO",
				stock: 10,
				stockMinimo: 1,
				unidadMedida: "ml",
				lote: "L",
				fechaCaducidad: new Date("2030-01-01"),
				usuarioId,
				organizacionId: usuarios.a?.organizacionId as number,
			},
		});
		ganadoId = (
			await prisma.ganado.create({
				data: {
					identificador: `FOT-${sufijo}`,
					peso: 300,
					fechaNacimiento: new Date("2024-01-01"),
					sexo: "MACHO",
					razaId: raza.id,
					terrenoId: terreno.id,
					propietarioId: propietario.id,
					organizacionId: usuarios.a?.organizacionId as number,
				},
			})
		).id;
		tratamientoId = (
			await prisma.tratamientoMedico.create({
				data: {
					ganadoId,
					diagnostico: "Dx",
					fechaInicio: new Date(),
					fechaFin: new Date(),
					insumoId: insumo.id,
					dosisDiaria: 1,
				},
			})
		).id;
	});

	afterAll(async () => {
		if (!prisma) return;
		await borrarUsuariosYRanchos(
			prisma,
			Object.values(usuarios).map((u) => u.id),
		);
	});

	const casos = [
		["fotos", () => `/api/ganado/${ganadoId}/fotos`, "foto", () => png],
		[
			"adjuntos",
			() => `/api/tratamientos-medicos/${tratamientoId}/adjuntos`,
			"archivo",
			() => pdf,
		],
	] as const;

	for (const [nombre, url, campo, archivo] of casos) {
		it(`${nombre}: agrega varios, los lista, aísla por usuario y elimina`, async () => {
			const creados: Archivo[] = [];
			for (let i = 0; i < 2; i++) {
				const res = await call("a", "POST", url(), form(campo, archivo()));
				expect(res.status).toBe(201);
				creados.push((await res.json()) as Archivo);
			}
			const [primero, segundo] = creados as [Archivo, Archivo];
			expect(await existe(primero.ruta)).toBe(true);

			const lista = (await (await call("a", "GET", url())).json()) as Archivo[];
			expect(lista.map((x) => x.id)).toEqual([segundo.id, primero.id]);
			if (nombre === "adjuntos") expect(lista[0]?.nombre).toBe("receta.pdf");

			// Otro usuario ni lee, ni sube, ni borra
			expect((await call("b", "GET", url())).status).toBe(404);
			expect(
				(await call("b", "POST", url(), form(campo, archivo()))).status,
			).toBe(404);
			expect((await call("b", "DELETE", `${url()}/${primero.id}`)).status).toBe(
				404,
			);

			for (const x of creados) {
				expect((await call("a", "DELETE", `${url()}/${x.id}`)).status).toBe(
					204,
				);
				expect(await existe(x.ruta)).toBe(false);
			}
			expect((await call("a", "DELETE", `${url()}/${primero.id}`)).status).toBe(
				404,
			);
		});

		it(`${nombre}: rechaza contenido no permitido y peticiones sin archivo`, async () => {
			const html = new File(["<html></html>"], "a.png", { type: "image/png" });
			expect((await call("a", "POST", url(), form(campo, html))).status).toBe(
				400,
			);
			expect(
				(await call("a", "POST", url(), form("otro", archivo()))).status,
			).toBe(400);
		});
	}
});
