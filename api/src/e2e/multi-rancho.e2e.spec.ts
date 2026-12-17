/**
 * E2E del aislamiento entre ranchos, la gestión de miembros y el registro con invitación, contra
 * una BD real (migraciones y seed aplicados). Se omite salvo que se indique E2E_DATABASE_URL.
 */
import { afterAll, beforeAll, describe, expect, it, mock } from "bun:test";
import jwt from "jsonwebtoken";
import { borrarUsuariosYRanchos } from "./rancho";

const E2E_URL = process.env.E2E_DATABASE_URL;
if (E2E_URL) {
	process.env.DATABASE_URL = E2E_URL;
}
process.env.JWT_SECRET ??= "e2e-secret";

type App = { request: (path: string, init?: RequestInit) => Promise<Response> };
type Prisma = typeof import("@/core/config/prisma").prisma;
type Datos = Record<string, unknown>;
type Ids = Record<
	| "terreno"
	| "propietario"
	| "macho"
	| "hembra"
	| "veterinario"
	| "insumo"
	| "alimento"
	| "lote"
	| "racion"
	| "sesion"
	| "plan"
	| "tratamiento"
	| "evento"
	| "gasto"
	| "transaccion"
	| "foto"
	| "borrado",
	number
>;

/** Según el módulo, lo ajeno da 403 o 404 (nunca 400: el cuerpo enviado es válido). */
const AJENO = [403, 404];

describe.skipIf(!E2E_URL)("Multi-rancho (e2e)", () => {
	let app: App;
	let prisma: Prisma;
	const sufijo = `${Date.now()}`;
	const usuarios: Record<string, { id: number; token: string }> = {};
	const correos: { para: string; texto: string }[] = [];
	let ranchoA: number;
	let ranchoB: number;
	let a: Ids;
	let b: Ids;
	let razaId: number;
	let motivoBajaId: number;

	const email = (clave: string) => `${clave}-mr-${sufijo}@e2e.test`;

	const iniciarSesion = (clave: string, id: number, role = "USER") => {
		const token = jwt.sign(
			{ id, email: email(clave), role },
			process.env.JWT_SECRET as string,
			{ expiresIn: "15m" },
		);
		usuarios[clave] = { id, token };
	};

	/** Con TODOS los permisos: así un 404 demuestra el aislamiento y no una falta de permiso. */
	const crearUsuario = async (clave: string, role: "USER" | "ADMIN") => {
		const permisos = await prisma.permission.findMany({ select: { id: true } });
		const { id } = await prisma.user.create({
			data: {
				email: email(clave),
				name: clave,
				password: "x",
				roles: { create: { role: { connect: { name: role } } } },
				directPermissions: {
					create: permisos.map((p) => ({ permissionId: p.id })),
				},
			},
		});
		iniciarSesion(clave, id, role);
	};

	const call = (
		clave: string,
		method: string,
		path: string,
		body?: Datos | FormData,
		rancho?: number | string,
	) => {
		const headers: Record<string, string> = {
			Authorization: `Bearer ${usuarios[clave]?.token}`,
		};
		if (rancho !== undefined) headers["X-Organizacion-Id"] = String(rancho);
		if (body && !(body instanceof FormData)) {
			headers["Content-Type"] = "application/json";
		}
		return app.request(path, {
			method,
			headers,
			body: body instanceof FormData ? body : body && JSON.stringify(body),
		});
	};
	const anonimo = (path: string, body: Datos) =>
		app.request(path, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(body),
		});

	const form = (campos: Datos) => {
		const data = new FormData();
		for (const [k, v] of Object.entries(campos)) data.append(k, String(v));
		return data;
	};

	// Altas con referencias a otros registros: [ruta, cuerpo]. Los campos `…Id` son los que se cruzan.
	let serie = 0;
	const altas = (i: Ids): Record<string, [string, Datos, "form"?]> => ({
		ganado: [
			"/api/ganado",
			{
				identificador: `G${++serie}-${sufijo}`,
				peso: 100,
				fechaNacimiento: "2025-06-01",
				sexo: "HEMBRA",
				razaId,
				terrenoId: i.terreno,
				propietarioId: i.propietario,
				padreId: i.macho,
				madreId: i.hembra,
			},
			"form",
		],
		sesion: [
			"/api/sesiones-sanitarias",
			{
				fecha: "2026-01-01",
				veterinarioId: i.veterinario,
				descripcion: "Vacunación",
				insumoId: i.insumo,
				aplicaciones: [{ ganadoId: i.macho, dosisAplicada: 1 }],
			},
		],
		plan: [
			"/api/sesiones-sanitarias/planes",
			{
				nombre: "Plan",
				descripcion: "Plan anual",
				frecuenciaDias: 30,
				dosisPorAnimal: 1,
				veterinarioId: i.veterinario,
				insumoId: i.insumo,
				terrenoId: i.terreno,
				proximaEjecucion: "2030-01-01",
			},
		],
		tratamiento: [
			"/api/tratamientos-medicos",
			{
				ganadoId: i.macho,
				diagnostico: "Cojera",
				fechaInicio: "2026-01-01",
				fechaFin: "2026-01-05",
				insumoId: i.insumo,
				dosisDiaria: 1,
				veterinarioId: i.veterinario,
			},
		],
		evento: [
			"/api/reproduccion",
			{
				hembraId: i.hembra,
				machoId: i.macho,
				tipo: "MONTA",
				fecha: "2026-01-01",
			},
		],
		lote: [
			"/api/lotes",
			{
				nombre: `Lote ${++serie}`,
				proposito: "ENGORDA",
				terrenoId: i.terreno,
				ganadoIds: [i.hembra],
			},
		],
		racion: [
			"/api/alimentacion/raciones",
			{
				nombre: "Ración",
				insumoId: i.alimento,
				terrenoId: i.terreno,
				loteId: i.lote,
				cantidadDiariaPorAnimal: 1,
			},
		],
		gasto: [
			"/api/comercial/gastos",
			{
				categoria: "MANO_OBRA",
				concepto: "Arreo",
				monto: 10,
				fecha: "2026-01-01",
				terrenoId: i.terreno,
				ganadoId: i.macho,
				loteId: i.lote,
			},
		],
		compra: [
			"/api/comercial/transacciones/compra",
			{
				fecha: "2026-01-01",
				contraparte: "Vendedor",
				items: [
					{
						identificador: `C${++serie}-${sufijo}`,
						peso: 100,
						fechaNacimiento: "2025-01-01",
						sexo: "MACHO",
						razaId,
						terrenoId: i.terreno,
						propietarioId: i.propietario,
						precio: 100,
					},
				],
			},
		],
	});

	const crear = async (
		clave: string,
		rancho: number,
		path: string,
		body: Datos | FormData,
	) => {
		const res = await call(clave, "POST", path, body, rancho);
		const json = (await res.json()) as { id: number };
		expect({ path, status: res.status, json }).toMatchObject({ status: 201 });
		return json.id;
	};

	/** Un registro de cada tipo, dado de alta por la API. */
	const poblar = async (clave: string, rancho: number): Promise<Ids> => {
		const alta = (path: string, body: Datos | FormData) =>
			crear(clave, rancho, path, body);
		const i = {} as Ids;
		i.terreno = await alta(
			"/api/terrenos",
			form({
				nombre: `Terreno de ${clave}`,
				ubicacion: "x",
				extensionHectareas: 5,
				capacidadMaxima: 50,
			}),
		);
		i.propietario = await alta("/api/propietarios", form({ nombre: "P" }));
		for (const sexo of ["MACHO", "HEMBRA"] as const) {
			i[sexo === "MACHO" ? "macho" : "hembra"] = await alta(
				"/api/ganado",
				form({
					identificador: `${sexo}-${clave}-${sufijo}`,
					peso: 300,
					fechaNacimiento: "2020-01-01",
					sexo,
					razaId,
					terrenoId: i.terreno,
					propietarioId: i.propietario,
				}),
			);
		}
		i.veterinario = await alta("/api/veterinarios", {
			nombre: "Vet",
			telefono: "555",
			cedulaProfesional: `CED-${sufijo}`,
		});
		for (const [campo, tipo] of [
			["insumo", "MEDICAMENTO"],
			["alimento", "ALIMENTO"],
		] as const) {
			i[campo] = await alta("/api/insumos", {
				nombre: `${tipo} de ${clave}`,
				tipo,
				stockInicial: 1000,
				stockMinimo: 5000,
				unidadMedida: "kg",
				lote: "L1",
				fechaCaducidad: "2030-01-01",
			});
		}
		for (const campo of [
			"lote",
			"racion",
			"sesion",
			"plan",
			"tratamiento",
			"evento",
			"gasto",
		] as const) {
			const [path, body] = altas(i)[campo] as [string, Datos];
			i[campo] = await alta(path, body);
		}
		const [rutaCompra, compra] = altas(i).compra as [string, Datos];
		i.transaccion = await alta(rutaCompra, compra);
		i.foto = (
			await prisma.fotoGanado.create({
				data: { ganadoId: i.macho, ruta: "/uploads/x.png" },
			})
		).id;
		i.borrado = await alta("/api/propietarios", form({ nombre: "Borrado" }));
		await call(
			clave,
			"DELETE",
			`/api/propietarios/${i.borrado}`,
			undefined,
			rancho,
		);
		return i;
	};

	const tokenDe = (para: string) =>
		correos
			.findLast((c) => c.para === para)
			?.texto.match(/token=([a-f0-9]+)/)?.[1] as string;

	const invitar = (clave: string, rancho: number, para: string, rol: string) =>
		call(
			clave,
			"POST",
			"/api/organizaciones/invitaciones",
			{ email: para, rol },
			rancho,
		);

	/** Invita a una cuenta existente y acepta con ella. */
	const unir = async (clave: string, rancho: number, rol: string) => {
		expect((await invitar("a", rancho, email(clave), rol)).status).toBe(201);
		const token = tokenDe(email(clave));
		expect(
			(
				await call(clave, "POST", "/api/organizaciones/invitaciones/aceptar", {
					token,
				})
			).status,
		).toBe(200);
	};

	beforeAll(async () => {
		const { container } = await import(
			"@/core/shared/infrastructure/di/container"
		);
		container.resolve<{ enviar: unknown }>("EmailService").enviar = mock(
			async (correo: (typeof correos)[number]) => {
				correos.push(correo);
			},
		);
		({ prisma } = await import("@/core/config/prisma"));
		({ app } = await import("@/core/shared/infrastructure/http/server"));
		razaId = (await prisma.raza.findFirstOrThrow()).id;
		motivoBajaId = (await prisma.motivoBaja.findFirstOrThrow()).id;

		for (const clave of ["a", "b", "doble", "miembro", "suelto"]) {
			await crearUsuario(clave, "USER");
		}
		await crearUsuario("admin", "ADMIN");

		// Los ranchos los da de alta el ADMIN de la plataforma
		const altaRancho = async (clave: string) => {
			const res = await call("admin", "POST", "/api/organizaciones", {
				nombre: `Rancho ${clave} ${sufijo}`,
				dueno: { nombre: `Dueño ${clave}`, email: email(clave) },
			});
			expect(res.status).toBe(201);
			return ((await res.json()) as { id: number }).id;
		};
		ranchoA = await altaRancho("a");
		ranchoB = await altaRancho("b");
		await prisma.miembro.createMany({
			data: [ranchoA, ranchoB].map((organizacionId) => ({
				organizacionId,
				usuarioId: usuarios.doble?.id as number,
				rol: "DUENO" as const,
			})),
		});

		a = await poblar("a", ranchoA);
		b = await poblar("b", ranchoB);
		// Avisos de ambos ranchos (hay insumos bajo mínimo)
		await call("a", "POST", "/api/salud/evaluar-alertas");
		await call("b", "POST", "/api/salud/evaluar-alertas");
	}, 30_000);

	afterAll(async () => {
		if (!prisma) return;
		const nuevos = await prisma.user.findMany({
			where: { email: { endsWith: `-mr-${sufijo}@e2e.test` } },
		});
		await borrarUsuariosYRanchos(
			prisma,
			nuevos.map((u) => u.id),
		);
	});

	const lecturas = (i: Ids) => [
		`/api/terrenos/${i.terreno}`,
		`/api/terrenos/${i.terreno}/capacidad`,
		`/api/propietarios/${i.propietario}`,
		`/api/ganado/${i.macho}`,
		`/api/ganado/${i.macho}/ficha-pdf`,
		`/api/ganado/${i.macho}/genealogia`,
		`/api/ganado/${i.macho}/pesajes`,
		`/api/ganado/${i.macho}/traslados`,
		`/api/ganado/${i.macho}/fotos`,
		`/api/veterinarios/${i.veterinario}`,
		`/api/insumos/${i.insumo}`,
		`/api/insumos/${i.insumo}/kardex`,
		`/api/sesiones-sanitarias/${i.sesion}`,
		`/api/sesiones-sanitarias/ganado/${i.macho}/historial`,
		`/api/sesiones-sanitarias/ganado/${i.macho}/historial/pdf`,
		`/api/tratamientos-medicos/${i.tratamiento}`,
		`/api/tratamientos-medicos/ganado/${i.macho}`,
		`/api/tratamientos-medicos/${i.tratamiento}/adjuntos`,
		`/api/lotes/${i.lote}`,
		`/api/comercial/transacciones/${i.transaccion}`,
		`/api/comercial/transacciones/${i.transaccion}/pdf`,
		`/api/comercial/rentabilidad/ganado/${i.macho}`,
	];

	const escrituras = (
		i: Ids,
		propio: Ids,
	): [string, string, (Datos | FormData)?][] => [
		["PUT", `/api/terrenos/${i.terreno}`, form({ nombre: "hack" })],
		["DELETE", `/api/terrenos/${i.terreno}`],
		["PUT", `/api/propietarios/${i.propietario}`, form({ nombre: "hack" })],
		["DELETE", `/api/propietarios/${i.propietario}`],
		["PUT", `/api/ganado/${i.macho}`, form({ peso: 1 })],
		["DELETE", `/api/ganado/${i.macho}`],
		["POST", `/api/ganado/${i.macho}/pesajes`, { peso: 1 }],
		["POST", `/api/ganado/${i.macho}/traslados`, { terrenoId: propio.terreno }],
		[
			"POST",
			`/api/ganado/${i.macho}/baja`,
			{ motivoBajaId, fechaBaja: "2026-01-01" },
		],
		["DELETE", `/api/ganado/${i.macho}/fotos/${i.foto}`],
		// La foto ajena a través de un animal propio
		["DELETE", `/api/ganado/${propio.macho}/fotos/${i.foto}`],
		["PUT", `/api/veterinarios/${i.veterinario}`, { nombre: "hack" }],
		["DELETE", `/api/veterinarios/${i.veterinario}`],
		["PUT", `/api/insumos/${i.insumo}`, { nombre: "hack" }],
		["DELETE", `/api/insumos/${i.insumo}`],
		["POST", `/api/insumos/${i.insumo}/abastecer`, { cantidad: 1 }],
		["POST", `/api/insumos/${i.insumo}/consumir`, { cantidad: 1 }],
		[
			"POST",
			`/api/insumos/${i.insumo}/ajustar`,
			{ cantidadDelta: -1, motivo: "hack" },
		],
		["POST", `/api/sesiones-sanitarias/${i.sesion}/realizar`],
		["POST", `/api/sesiones-sanitarias/${i.sesion}/cancelar`],
		["DELETE", `/api/sesiones-sanitarias/${i.sesion}`],
		[
			"POST",
			"/api/sesiones-sanitarias/aplicacion",
			{ sesionId: i.sesion, ganadoId: propio.macho, dosisAplicada: 1 },
		],
		[
			"POST",
			"/api/sesiones-sanitarias/aplicacion",
			{ sesionId: propio.sesion, ganadoId: i.macho, dosisAplicada: 1 },
		],
		["PUT", `/api/sesiones-sanitarias/planes/${i.plan}`, { nombre: "hack" }],
		["DELETE", `/api/sesiones-sanitarias/planes/${i.plan}`],
		[
			"PUT",
			`/api/tratamientos-medicos/${i.tratamiento}`,
			{ diagnostico: "hack" },
		],
		["PATCH", `/api/tratamientos-medicos/${i.tratamiento}/finalizar`],
		["DELETE", `/api/tratamientos-medicos/${i.tratamiento}`],
		[
			"POST",
			"/api/tratamientos-medicos/aplicacion",
			{ tratamientoId: i.tratamiento },
		],
		["DELETE", `/api/reproduccion/${i.evento}`],
		["PUT", `/api/lotes/${i.lote}`, { nombre: "hack" }],
		["DELETE", `/api/lotes/${i.lote}`],
		["POST", `/api/lotes/${i.lote}/miembros`, { ganadoIds: [propio.macho] }],
		["POST", `/api/lotes/${propio.lote}/miembros`, { ganadoIds: [i.macho] }],
		["DELETE", `/api/lotes/${i.lote}/miembros/${i.hembra}`],
		[
			"POST",
			`/api/lotes/${i.lote}/traslado-masivo`,
			{ terrenoDestinoId: propio.terreno },
		],
		[
			"POST",
			`/api/lotes/${propio.lote}/traslado-masivo`,
			{ terrenoDestinoId: i.terreno },
		],
		[
			"POST",
			`/api/lotes/${i.lote}/pesaje-masivo`,
			{ items: [{ ganadoId: i.hembra, peso: 1 }] },
		],
		...[
			{ veterinarioId: i.veterinario, insumoId: propio.insumo },
			{ veterinarioId: propio.veterinario, insumoId: i.insumo },
		].map((refs): [string, string, Datos] => [
			"POST",
			`/api/lotes/${propio.lote}/vacunacion`,
			{ fecha: "2026-01-01", dosisPorAnimal: 1, descripcion: "x", ...refs },
		]),
		["PUT", `/api/alimentacion/raciones/${i.racion}`, { nombre: "hack" }],
		["DELETE", `/api/alimentacion/raciones/${i.racion}`],
		["POST", `/api/alimentacion/raciones/${i.racion}/suministrar`, {}],
		[
			"POST",
			"/api/comercial/transacciones/venta",
			{
				fecha: "2026-01-02",
				contraparte: "x",
				items: [{ ganadoId: i.macho, precio: 1 }],
			},
		],
		["DELETE", `/api/comercial/transacciones/${i.transaccion}`],
		["PUT", `/api/comercial/gastos/${i.gasto}`, { monto: 1 }],
		["DELETE", `/api/comercial/gastos/${i.gasto}`],
		["POST", `/api/papelera/propietario/${i.borrado}/restaurar`],
		["DELETE", `/api/papelera/propietario/${i.borrado}`],
		// Editar lo propio para que apunte a lo ajeno
		[
			"PUT",
			`/api/ganado/${propio.macho}`,
			form({ propietarioId: i.propietario }),
		],
		["PUT", `/api/ganado/${propio.macho}`, form({ terrenoId: i.terreno })],
		["PUT", `/api/ganado/${propio.macho}`, form({ padreId: i.macho })],
		["PUT", `/api/ganado/${propio.macho}`, form({ madreId: i.hembra })],
		...[{ terrenoId: i.terreno }, { propietarioId: i.propietario }].map(
			(ajeno): [string, string, Datos] => [
				"POST",
				"/api/reproduccion",
				{
					hembraId: propio.hembra,
					tipo: "PARTO",
					fecha: "2026-01-02",
					crias: [{ identificador: "cria", sexo: "MACHO", peso: 30, ...ajeno }],
				},
			],
		),
		["POST", `/api/ganado/${propio.macho}/traslados`, { terrenoId: i.terreno }],
		[
			"PUT",
			`/api/tratamientos-medicos/${propio.tratamiento}`,
			{ insumoId: i.insumo },
		],
		[
			"PUT",
			`/api/tratamientos-medicos/${propio.tratamiento}`,
			{ veterinarioId: i.veterinario },
		],
		...(["veterinarioId", "insumoId", "terrenoId"] as const).map(
			(campo): [string, string, Datos] => [
				"PUT",
				`/api/sesiones-sanitarias/planes/${propio.plan}`,
				{ [campo]: i[campo.slice(0, -2) as keyof Ids] },
			],
		),
		["PUT", `/api/lotes/${propio.lote}`, { terrenoId: i.terreno }],
		[
			"PUT",
			`/api/alimentacion/raciones/${propio.racion}`,
			{ terrenoId: i.terreno },
		],
		["PUT", `/api/alimentacion/raciones/${propio.racion}`, { loteId: i.lote }],
		[
			"PUT",
			`/api/alimentacion/raciones/${propio.racion}`,
			{ insumoId: i.alimento },
		],
		["PUT", `/api/comercial/gastos/${propio.gasto}`, { ganadoId: i.macho }],
		["PUT", `/api/comercial/gastos/${propio.gasto}`, { loteId: i.lote }],
		["PUT", `/api/comercial/gastos/${propio.gasto}`, { terrenoId: i.terreno }],
	];

	/** Todo lo que hay en un rancho, para comprobar que nada cambió. */
	const instantanea = async (rancho: number) => {
		const filtro = { organizacionId: rancho };
		const conEliminados = { ...filtro, deletedAt: undefined };
		const orden = { orderBy: { id: "asc" as const } };
		return JSON.stringify([
			await prisma.ganado.findMany({
				where: conEliminados,
				include: {
					pesajes: true,
					traslados: true,
					fotos: true,
					lotes: true,
					aplicacionesSanitarias: true,
					tratamientosMedicos: true,
					eventosComoHembra: true,
				},
				...orden,
			}),
			await prisma.terreno.findMany({ where: conEliminados, ...orden }),
			await prisma.propietario.findMany({ where: conEliminados, ...orden }),
			await prisma.veterinario.findMany({ where: conEliminados, ...orden }),
			await prisma.insumo.findMany({ where: conEliminados, ...orden }),
			await prisma.sesionSanitaria.findMany({
				where: { insumo: filtro, deletedAt: undefined },
				...orden,
			}),
			await prisma.planSanitario.findMany({ where: conEliminados, ...orden }),
			await prisma.lote.findMany({ where: conEliminados, ...orden }),
			await prisma.racionAlimentacion.findMany({
				where: conEliminados,
				...orden,
			}),
			await prisma.gasto.findMany({ where: conEliminados, ...orden }),
			await prisma.transaccion.findMany({ where: conEliminados, ...orden }),
		]);
	};

	// `a` solo está en A; `doble` está en A y en B, pero trabaja con A activo
	for (const quien of ["a", "doble"]) {
		describe(`desde el rancho A (${quien})`, () => {
			it("no lee nada de B por id, y sí lo suyo", async () => {
				const fallos: unknown[] = [];
				for (const path of lecturas(b)) {
					const res = await call(quien, "GET", path, undefined, ranchoA);
					if (!AJENO.includes(res.status)) fallos.push([path, res.status]);
				}
				expect(fallos).toEqual([]);
				for (const path of lecturas(a)) {
					const res = await call(quien, "GET", path, undefined, ranchoA);
					expect({ path, status: res.status }).toEqual({ path, status: 200 });
				}
			});

			it("no edita, borra ni opera nada de B por id", async () => {
				const fallos: unknown[] = [];
				const antes = await instantanea(ranchoB);
				for (const [method, path, body] of escrituras(b, a)) {
					const res = await call(quien, method, path, body, ranchoA);
					if (!AJENO.includes(res.status))
						fallos.push([method, path, body, res.status]);
				}
				expect(fallos).toEqual([]);
				expect(await instantanea(ranchoB)).toBe(antes);
			});

			it("no referencia nada de B al dar de alta", async () => {
				const fallos: unknown[] = [];
				const antes = await instantanea(ranchoB);
				for (const nombre of Object.keys(altas(a))) {
					const propias = altas(a)[nombre] as [string, Datos, "form"?];
					const ajenas = altas(b)[nombre] as [string, Datos, "form"?];
					const [path, , tipo] = propias;
					const enviar = (cuerpo: Datos) =>
						call(quien, "POST", path, tipo ? form(cuerpo) : cuerpo, ranchoA);
					const campos = Object.keys(propias[1]).filter(
						(k) =>
							(/Ids?$/.test(k) && k !== "razaId") ||
							Array.isArray(propias[1][k]),
					);
					expect(campos.length).toBeGreaterThan(0);
					for (const campo of campos) {
						const res = await enviar({
							...propias[1],
							[campo]: ajenas[1][campo],
						});
						if (!AJENO.includes(res.status))
							fallos.push([nombre, campo, res.status]);
					}
					// El mismo cuerpo con referencias propias sí vale: el 404 era por la referencia
					const ok = await enviar(propias[1]);
					expect({ nombre, status: ok.status }).toEqual({
						nombre,
						status: 201,
					});
				}
				expect(fallos).toEqual([]);
				expect(await instantanea(ranchoB)).toBe(antes);
			});

			it("los listados, búsquedas, reportes y avisos solo traen lo de A", async () => {
				const contenido = async (rancho: number, path: string) => {
					const res = await call(quien, "GET", path, undefined, rancho);
					expect({ path, status: res.status }).toEqual({ path, status: 200 });
					return res.text();
				};
				// [ruta, texto propio esperado, texto de B que no puede aparecer]
				const textos: [string, string, string][] = [
					["/api/terrenos", "Terreno de a", "Terreno de b"],
					["/api/terrenos/rotacion", "Terreno de a", "Terreno de b"],
					["/api/ganado", `MACHO-a-${sufijo}`, `MACHO-b-${sufijo}`],
					["/api/ganado/exportar/csv", "MACHO-a-", "MACHO-b-"],
					["/api/insumos", "ALIMENTO de a", "ALIMENTO de b"],
					["/api/insumos/criticos", "ALIMENTO de a", "ALIMENTO de b"],
					["/api/insumos/exportar/csv", "ALIMENTO de a", "ALIMENTO de b"],
					["/api/alimentacion/autonomia", "ALIMENTO de a", "ALIMENTO de b"],
					["/api/notificaciones", "de a", "de b"],
				];
				for (const [path, propio, ajeno] of textos) {
					if (quien === "doble" && path === "/api/notificaciones") continue;
					const texto = await contenido(ranchoA, path);
					expect({ path, propio: texto.includes(propio) }).toEqual({
						path,
						propio: true,
					});
					expect({ path, ajeno: texto.includes(ajeno) }).toEqual({
						path,
						ajeno: false,
					});
				}

				const listados: [string, number, number][] = [
					["/api/propietarios", a.propietario, b.propietario],
					["/api/veterinarios", a.veterinario, b.veterinario],
					["/api/sesiones-sanitarias", a.sesion, b.sesion],
					["/api/sesiones-sanitarias/planes", a.plan, b.plan],
					["/api/tratamientos-medicos", a.tratamiento, b.tratamiento],
					["/api/reproduccion", a.evento, b.evento],
					["/api/lotes", a.lote, b.lote],
					["/api/alimentacion/raciones", a.racion, b.racion],
					["/api/comercial/gastos", a.gasto, b.gasto],
					["/api/comercial/transacciones", a.transaccion, b.transaccion],
					["/api/papelera/propietario", a.borrado, b.borrado],
				];
				for (const [path, propio, ajeno] of listados) {
					const json = JSON.parse(await contenido(ranchoA, path));
					const ids = (json.data ?? json).map((f: { id: number }) => f.id);
					expect({ path, ids }).toEqual({
						path,
						ids: expect.arrayContaining([propio]),
					});
					expect(ids).not.toContain(ajeno);
				}

				// Filtrar por un id ajeno no lo destapa
				for (const path of [
					`/api/ganado?terrenoId=${b.terreno}`,
					`/api/ganado?identificador=MACHO-b-${sufijo}`,
					`/api/reproduccion?ganadoId=${b.hembra}`,
					`/api/sesiones-sanitarias?veterinarioId=${b.veterinario}`,
					`/api/tratamientos-medicos?ganadoId=${b.macho}`,
					`/api/comercial/gastos?ganadoId=${b.macho}`,
					`/api/alimentacion/raciones?terrenoId=${b.terreno}`,
				]) {
					const texto = await contenido(ranchoA, path);
					expect({ path, hay: texto.includes(`-b-${sufijo}`) }).toEqual({
						path,
						hay: false,
					});
				}
			});
		});
	}

	describe("rancho activo", () => {
		it("con dos ranchos, la cabecera decide y cada uno ve lo suyo (también el dashboard en caché)", async () => {
			const resumen = async (rancho: number) =>
				(
					await call(
						"doble",
						"GET",
						"/api/dashboard/resumen",
						undefined,
						rancho,
					)
				).text();
			const deA = await resumen(ranchoA);
			const deB = await resumen(ranchoB);
			expect(deA).toContain("Terreno de a");
			expect(deA).not.toContain("Terreno de b");
			expect(deB).toContain("Terreno de b");
			expect(deB).not.toContain("Terreno de a");
			for (const path of lecturas(b)) {
				const res = await call("doble", "GET", path, undefined, ranchoB);
				expect({ path, status: res.status }).toEqual({ path, status: 200 });
			}
		});

		it("con dos ranchos y sin cabecera no se adivina: 400", async () => {
			const res = await call("doble", "GET", "/api/ganado");
			expect(res.status).toBe(400);
			expect(await res.json()).toMatchObject({
				error: { details: { motivo: "RANCHO" } },
			});
		});

		it("una cabecera de un rancho ajeno o mal formada da 403", async () => {
			for (const rancho of [ranchoB, 999_999_999, "0", "x", `${ranchoA}.0`]) {
				const res = await call("a", "GET", "/api/ganado", undefined, rancho);
				expect({ rancho, status: res.status }).toEqual({ rancho, status: 403 });
			}
		});

		it("sin ranchos no hay datos, tampoco para el ADMIN de la plataforma", async () => {
			for (const quien of ["suelto", "admin"]) {
				expect((await call(quien, "GET", "/api/ganado")).status).toBe(403);
				expect(
					(await call(quien, "GET", "/api/ganado", undefined, ranchoA)).status,
				).toBe(403);
			}
		});

		it("cada uno ve solo sus ranchos; solo el ADMIN los ve todos y los crea", async () => {
			const mios = async (quien: string) =>
				(
					(await (await call(quien, "GET", "/api/organizaciones")).json()) as {
						id: number;
					}[]
				).map((r) => r.id);
			expect(await mios("a")).toEqual([ranchoA]);
			expect((await mios("doble")).sort()).toEqual([ranchoA, ranchoB].sort());
			expect(await mios("admin")).toEqual([]);

			expect((await call("a", "GET", "/api/organizaciones/todas")).status).toBe(
				403,
			);
			expect(
				(await call("admin", "GET", "/api/organizaciones/todas")).status,
			).toBe(200);
			const alta = await call("a", "POST", "/api/organizaciones", {
				nombre: "Mío",
				dueno: { nombre: "Dueño a", email: email("a") },
			});
			expect(alta.status).toBe(403);
		});

		it("la auditoría de un rancho no muestra la de otro", async () => {
			await new Promise((r) => setTimeout(r, 100)); // se escribe tras responder
			const ver = async (quien: string) =>
				(await (
					await call(quien, "GET", `/api/auditoria?usuarioId=${usuarios.b?.id}`)
				).json()) as { data: unknown[] };
			expect((await ver("a")).data).toHaveLength(0);
			expect((await ver("b")).data.length).toBeGreaterThan(0);
			expect((await ver("admin")).data.length).toBeGreaterThan(0);

			const uso = (await (
				await call("a", "GET", "/api/auditoria/uso?dias=7")
			).json()) as { usuario: { id: number } }[];
			expect(uso.map((u) => u.usuario.id)).not.toContain(usuarios.b?.id);
		});

		it("un aviso de otro rancho no se puede marcar como leído", async () => {
			const aviso = await prisma.notificacion.findFirstOrThrow({
				where: { organizacionId: ranchoB, usuarioId: usuarios.doble?.id },
			});
			const leer = (quien: string, rancho: number) =>
				call(
					quien,
					"POST",
					`/api/notificaciones/${aviso.id}/leer`,
					undefined,
					rancho,
				);
			expect((await leer("a", ranchoA)).status).toBe(404);
			expect((await leer("doble", ranchoA)).status).toBe(404);
			await call(
				"doble",
				"POST",
				"/api/notificaciones/leer-todas",
				undefined,
				ranchoA,
			);
			expect(
				(
					await prisma.notificacion.findUniqueOrThrow({
						where: { id: aviso.id },
					})
				).leidaAt,
			).toBeNull();
			expect((await leer("doble", ranchoB)).status).toBe(200);
		});
	});

	describe("miembros", () => {
		const miembro = (clave: string) =>
			`/api/organizaciones/miembros/${usuarios[clave]?.id}`;

		it("un compañero ve los datos del rancho y un MIEMBRO no gestiona a nadie", async () => {
			await unir("miembro", ranchoA, "MIEMBRO");
			expect(
				(await call("miembro", "GET", `/api/ganado/${a.macho}`)).status,
			).toBe(200);

			expect(
				(await invitar("miembro", ranchoA, email("z"), "MIEMBRO")).status,
			).toBe(403);
			expect((await call("miembro", "DELETE", miembro("a"))).status).toBe(403);
			expect(
				(await call("miembro", "PATCH", miembro("miembro"), { rol: "DUENO" }))
					.status,
			).toBe(403);
		});

		it("un ADMIN gestiona miembros pero no toca ni nombra dueños", async () => {
			expect(
				(await call("a", "PATCH", miembro("miembro"), { rol: "ADMIN" })).status,
			).toBe(204);
			expect(
				(await invitar("miembro", ranchoA, email("z"), "DUENO")).status,
			).toBe(403);
			expect((await call("miembro", "DELETE", miembro("a"))).status).toBe(403);
			expect(
				(await call("miembro", "PATCH", miembro("miembro"), { rol: "DUENO" }))
					.status,
			).toBe(403);
			expect(
				(await invitar("miembro", ranchoA, email("z"), "MIEMBRO")).status,
			).toBe(201);
		});

		it("no se gestionan miembros ni invitaciones de otro rancho", async () => {
			expect((await call("a", "DELETE", miembro("b"))).status).toBe(404);
			expect(
				(await call("a", "PATCH", miembro("b"), { rol: "MIEMBRO" })).status,
			).toBe(404);
			await invitar("b", ranchoB, email("y"), "MIEMBRO");
			const { id } = await prisma.invitacion.findFirstOrThrow({
				where: { email: email("y") },
			});
			expect(
				(await call("a", "DELETE", `/api/organizaciones/invitaciones/${id}`))
					.status,
			).toBe(404);
			expect(
				(await call("b", "DELETE", `/api/organizaciones/invitaciones/${id}`))
					.status,
			).toBe(204);
		});

		it("expulsar corta el acceso al momento, con el mismo token, y anula sus invitaciones", async () => {
			const token = tokenDe(email("z"));
			expect((await call("miembro", "GET", "/api/ganado")).status).toBe(200);
			expect((await call("a", "DELETE", miembro("miembro"))).status).toBe(204);
			expect((await call("miembro", "GET", "/api/ganado")).status).toBe(403);
			expect(
				(await call("miembro", "GET", "/api/ganado", undefined, ranchoA))
					.status,
			).toBe(403);
			expect((await anonimo("/api/auth/invitacion", { token })).status).toBe(
				400,
			);
		});

		it("siempre queda un dueño, aunque los dos intenten salir a la vez", async () => {
			const quitar = (quien: string, a_quien: string) =>
				call(quien, "DELETE", miembro(a_quien), undefined, ranchoB);
			const estados = (
				await Promise.all([quitar("b", "doble"), quitar("doble", "b")])
			).map((r) => r.status);
			expect(estados.filter((s) => s === 204)).toHaveLength(1);

			const [ultimo, ...resto] = await prisma.miembro.findMany({
				where: { organizacionId: ranchoB, rol: "DUENO" },
			});
			expect(resto).toHaveLength(0);
			const clave = ultimo?.usuarioId === usuarios.b?.id ? "b" : "doble";
			expect((await quitar(clave, clave)).status).toBe(409);
			expect(
				(
					await call(
						clave,
						"PATCH",
						miembro(clave),
						{ rol: "MIEMBRO" },
						ranchoB,
					)
				).status,
			).toBe(409);
		});
	});

	describe("registro e invitaciones", () => {
		const registrar = (token?: string, extra: Datos = {}) =>
			anonimo("/api/auth/register", {
				name: "Nueva",
				password: "ClaveSegura#123",
				...(token && { token }),
				...extra,
			});

		it("no hay registro público", async () => {
			expect((await registrar(undefined, { email: email("w") })).status).toBe(
				400,
			);
			expect(
				(await registrar("a".repeat(96), { email: email("w") })).status,
			).toBe(400);
			expect(
				await prisma.user.findFirst({ where: { email: email("w") } }),
			).toBeNull();
		});

		it("el token da de alta solo el correo invitado, una vez, y no se expone ni se guarda en claro", async () => {
			const res = await invitar("a", ranchoA, email("nueva"), "MIEMBRO");
			expect(res.status).toBe(201);
			const token = tokenDe(email("nueva"));
			expect(await res.text()).not.toContain(token);
			const guardada = await prisma.invitacion.findFirstOrThrow({
				where: { email: email("nueva") },
			});
			expect(guardada.tokenHash).not.toBe(token);

			// Otra cuenta no puede usarla
			expect(
				(
					await call(
						"suelto",
						"POST",
						"/api/organizaciones/invitaciones/aceptar",
						{ token },
					)
				).status,
			).toBe(403);

			// Dos altas a la vez: solo una prospera; el correo del cuerpo se ignora
			const estados = (
				await Promise.all([
					registrar(token, { email: email("otra") }),
					registrar(token, { email: email("otra") }),
				])
			).map((r) => r.status);
			expect(estados.filter((s) => s === 201)).toHaveLength(1);
			expect(await prisma.user.count({ where: { email: email("otra") } })).toBe(
				0,
			);
			const cuenta = await prisma.user.findFirstOrThrow({
				where: { email: email("nueva") },
				include: { membresias: true },
			});
			expect(cuenta.membresias).toMatchObject([
				{ organizacionId: ranchoA, rol: "MIEMBRO" },
			]);
			iniciarSesion("nueva", cuenta.id);
			expect((await call("nueva", "GET", "/api/ganado")).status).toBe(200);
			expect((await registrar(token)).status).toBe(400);
		});

		it("una invitación caducada o sustituida no sirve", async () => {
			await invitar("a", ranchoA, email("suelto"), "MIEMBRO");
			const primera = tokenDe(email("suelto"));
			await invitar("a", ranchoA, email("suelto"), "ADMIN");
			const segunda = tokenDe(email("suelto"));
			const aceptar = (token: string) =>
				call("suelto", "POST", "/api/organizaciones/invitaciones/aceptar", {
					token,
				});
			expect((await aceptar(primera)).status).toBe(400);

			await prisma.invitacion.updateMany({
				where: { email: email("suelto"), usadaEn: null },
				data: { expiraEn: new Date(Date.now() - 1000) },
			});
			expect((await aceptar(segunda)).status).toBe(400);
			expect((await call("suelto", "GET", "/api/ganado")).status).toBe(403);
		});

		it("el alta de un rancho crea la cuenta del dueño y le manda el enlace para su contraseña", async () => {
			const res = await call("admin", "POST", "/api/organizaciones", {
				nombre: `Rancho nuevo ${sufijo}`,
				dueno: { nombre: "Dueña", email: email("duena") },
			});
			expect(res.status).toBe(201);
			const rancho = (await res.json()) as {
				id: number;
				cuentaCreada: boolean;
			};
			expect(rancho.cuentaCreada).toBe(true);
			expect(
				(
					await anonimo("/api/auth/reset-password", {
						token: tokenDe(email("duena")),
						password: "ClaveSegura#123",
					})
				).status,
			).toBe(200);
			const login = await anonimo("/api/auth/login", {
				email: email("duena"),
				password: "ClaveSegura#123",
			});
			expect(login.status).toBe(200);
			expect(
				await prisma.miembro.findFirst({
					where: { organizacionId: rancho.id },
				}),
			).toMatchObject({ rol: "DUENO" });
		});
	});
});
