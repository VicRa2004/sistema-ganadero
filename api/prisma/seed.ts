import { prisma } from "../src/core/config/prisma";
import bcrypt from "bcrypt";
import { syncPermisos } from "../scripts/sync-permisos";

async function main() {
	console.log("🌱 Iniciando el proceso de seed...");

	// ─── 1. Roles ───────────────────────────────────────────────────────────────
	const rolesData = [
		{ name: "ADMIN", description: "Administrador con acceso total" },
		{
			name: "USER",
			description: "Usuario estándar de consulta y operación básica",
		},
	];

	const rolesMap: Record<
		string,
		{ id: number; name: string; description: string | null; isActive: boolean }
	> = {};

	for (const role of rolesData) {
		const dbRole = await prisma.role.upsert({
			where: { name: role.name },
			update: { description: role.description },
			create: role,
		});
		rolesMap[role.name] = dbRole;
	}
	console.log("✅ Roles inicializados");

	// ─── 2-3. Permisos del catálogo y su asignación a roles ─────────────────────
	await syncPermisos();

	// ─── 4. Usuarios de prueba ───────────────────────────────────────────────────
	const passwordHash = await bcrypt.hash("SecurePass123!", 10);

	const usersData = [
		{
			email: "admin@dev.com",
			name: "Administrador",
			password: passwordHash,
			roleName: "ADMIN",
		},
		{
			email: "user@dev.com",
			name: "Usuario Estándar",
			password: passwordHash,
			roleName: "USER",
		},
	];

	// Rancho del que es dueño cada usuario de prueba
	const ranchos = new Map<string, number>();
	for (const { roleName, ...userFields } of usersData) {
		// Crear o actualizar usuario
		const user = await prisma.user.upsert({
			where: { email: userFields.email },
			update: {
				name: userFields.name,
				password: userFields.password,
			},
			create: userFields,
		});

		const membresia =
			(await prisma.miembro.findFirst({
				where: { usuarioId: user.id, rol: "DUENO" },
				orderBy: { organizacionId: "asc" },
			})) ??
			(await prisma.miembro.create({
				data: {
					usuario: { connect: { id: user.id } },
					organizacion: { create: { nombre: `Rancho de ${user.name}` } },
					rol: "DUENO",
				},
			}));
		ranchos.set(user.email, membresia.organizacionId);

		const role = rolesMap[roleName];
		if (!role) continue;

		// Asignar el rol de forma idempotente a través de UserRole
		await prisma.userRole.upsert({
			where: { userId_roleId: { userId: user.id, roleId: role.id } },
			update: {},
			create: { userId: user.id, roleId: role.id },
		});

		// Purgar otros roles del usuario si queremos asegurar que solo tenga el rol de seed
		await prisma.userRole.deleteMany({
			where: {
				userId: user.id,
				roleId: { not: role.id },
			},
		});
	}

	// Opcional: Desactivar o eliminar roles obsoletos de la base de datos que no están en el seed (ej. "MOD")
	const activeRoleIds = Object.values(rolesMap).map((r) => r.id);
	await prisma.role.updateMany({
		where: {
			id: { notIn: activeRoleIds },
		},
		data: {
			isActive: false,
		},
	});

	console.log(
		"✅ Usuarios de prueba creados (CONTRASEÑA PARA TODOS: SecurePass123!)",
	);
	console.log("   - admin@dev.com (ADMIN) → todos los permisos");
	console.log(
		"   - user@dev.com  (USER)  → lectura global y operaciones de negocio",
	);

	// ─── 5. Semillas de Razas de Ganado ──────────────────────────────────────────
	const razasData = [
		{
			nombre: "Angus",
			descripcion:
				"Raza productora de carne de alta calidad, originaria de Escocia.",
		},
		{
			nombre: "Hereford",
			descripcion:
				"Excelente adaptabilidad y docilidad, carne de gran calidad.",
		},
		{
			nombre: "Charolais",
			descripcion:
				"Raza francesa de gran tamaño y musculatura, excelente rendimiento.",
		},
		{
			nombre: "Holstein",
			descripcion: "Raza lechera por excelencia, gran volumen de producción.",
		},
		{
			nombre: "Brahman",
			descripcion:
				"Raza tolerante al calor y parásitos, ideal para climas cálidos.",
		},
		{
			nombre: "Nelore",
			descripcion:
				"Muy resistente a climas tropicales y pasturas de baja calidad.",
		},
		{
			nombre: "Simmental",
			descripcion: "Doble propósito (carne y leche), gran crecimiento.",
		},
	];

	for (const raza of razasData) {
		// El nombre es único solo entre activos (índice parcial): no sirve como `where` de upsert
		const existente = await prisma.raza.findFirst({
			where: { nombre: raza.nombre },
		});
		if (existente) {
			await prisma.raza.update({
				where: { id: existente.id },
				data: { descripcion: raza.descripcion },
			});
		} else {
			await prisma.raza.create({ data: raza });
		}
	}
	console.log("✅ Razas de ganado inicializadas");

	// ─── 6. Semillas de Veterinarios ─────────────────────────────────────────────
	const duenoDe = async (email: string) => ({
		usuarioId: (await prisma.user.findUniqueOrThrow({ where: { email } })).id,
		organizacionId: ranchos.get(email) as number,
	});
	const admin = await duenoDe("admin@dev.com");
	const usuario = await duenoDe("user@dev.com");

	const veterinariosData = [
		{
			nombre: "Dr. Juan Pérez",
			telefono: "555-0199",
			cedulaProfesional: "VET-12345",
			especialidad: "Cirugía y Reproducción",
			...admin,
		},
		{
			nombre: "Dra. María López",
			telefono: "555-0188",
			cedulaProfesional: "VET-67890",
			especialidad: "Nutrición y Epidemiología",
			...usuario,
		},
	];

	for (const vet of veterinariosData) {
		const existente = await prisma.veterinario.findFirst({
			where: {
				cedulaProfesional: vet.cedulaProfesional,
				organizacionId: vet.organizacionId,
			},
		});
		if (existente) {
			await prisma.veterinario.update({
				where: { id: existente.id },
				data: {
					nombre: vet.nombre,
					telefono: vet.telefono,
					especialidad: vet.especialidad,
				},
			});
		} else {
			await prisma.veterinario.create({ data: vet });
		}
	}
	console.log("✅ Veterinarios inicializados");

	// ─── 7. Semillas de Motivos de Baja ──────────────────────────────────────────
	const motivosBajaData = [
		{ nombre: "VENTA", descripcion: "El animal fue vendido a un tercero." },
		{
			nombre: "MUERTE NATURAL",
			descripcion: "El animal falleció por causas naturales.",
		},
		{
			nombre: "ENFERMEDAD",
			descripcion:
				"El animal fue dado de baja por enfermedad grave o terminal.",
		},
		{ nombre: "ROBO", descripcion: "El animal fue robado." },
		{
			nombre: "SACRIFICIO",
			descripcion: "El animal fue sacrificado para consumo o por bienestar.",
		},
		{
			nombre: "OTRO",
			descripcion:
				"Motivo de baja no contemplado en las categorías anteriores.",
		},
	];

	for (const motivo of motivosBajaData) {
		await prisma.motivoBaja.upsert({
			where: { nombre: motivo.nombre },
			update: { descripcion: motivo.descripcion },
			create: motivo,
		});
	}
	console.log("✅ Motivos de baja inicializados");

	// ─── 8. Semillas de Insumos ───────────────────────────────────────────
	const insumosData = [
		{
			nombre: "Ivermectina 1%",
			tipo: "MEDICAMENTO" as const,
			stock: 500,
			stockMinimo: 100,
			unidadMedida: "ml",
			lote: "LOT-2026-001",
			fechaCaducidad: new Date("2027-12-31"),
			costoUnitario: 18.5,
			...admin,
		},
		{
			nombre: "Vacuna Triple Bovina",
			tipo: "VACUNA" as const,
			stock: 50,
			stockMinimo: 100,
			unidadMedida: "dosis",
			lote: "LOT-2026-002",
			fechaCaducidad: new Date("2026-11-30"),
			costoUnitario: 45.0,
			...admin,
		},
		{
			nombre: "Alimento Balanceado Engorda",
			tipo: "ALIMENTO" as const,
			stock: 2500,
			stockMinimo: 500,
			unidadMedida: "kg",
			lote: "LOT-2026-003",
			fechaCaducidad: new Date("2027-06-30"),
			costoUnitario: 8.2,
			...admin,
		},
	];

	for (const insumo of insumosData) {
		const existing = await prisma.insumo.findFirst({
			where: {
				nombre: insumo.nombre,
				lote: insumo.lote,
				organizacionId: admin.organizacionId,
			},
		});
		const record = existing
			? await prisma.insumo.update({
					where: { id: existing.id },
					data: {
						costoUnitario:
							existing.costoUnitario.toNumber() > 0
								? existing.costoUnitario
								: insumo.costoUnitario,
					},
				})
			: await prisma.insumo.create({ data: insumo });

		const tieneMovimientos = await prisma.movimientoInsumo.count({
			where: { insumoId: record.id },
		});
		if (tieneMovimientos === 0 && record.stock.toNumber() > 0) {
			await prisma.movimientoInsumo.create({
				data: {
					insumoId: record.id,
					tipo: "ENTRADA",
					cantidad: record.stock,
					delta: record.stock,
					costoUnitario: record.costoUnitario,
					motivo: "Saldo inicial (seed)",
					referenciaTipo: "INICIAL",
					usuarioId: admin.usuarioId,
				},
			});
		}
	}
	console.log("✅ Insumos de inventario inicializados");
}

main()
	.then(async () => {
		await prisma.$disconnect();
		console.log("🏁 Seed finalizado correctamente.");
	})
	.catch(async (e) => {
		console.error("❌ Error ejecutando seed:", e);
		await prisma.$disconnect();
		process.exit(1);
	});
