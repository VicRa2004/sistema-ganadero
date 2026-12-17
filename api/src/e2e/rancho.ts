type Prisma = typeof import("@/core/config/prisma").prisma;

/** Crea un rancho del que el usuario es dueño. Devuelve su id. */
export async function crearRancho(
	prisma: Prisma,
	usuarioId: number,
	nombre = `Rancho e2e ${usuarioId}`,
): Promise<number> {
	const rancho = await prisma.organizacion.create({
		data: { nombre, miembros: { create: { usuarioId, rol: "DUENO" } } },
	});
	return rancho.id;
}

/**
 * Borra los usuarios y todos los datos de los ranchos que crearon o en los que están.
 * SQL directo: incluye lo que está en la papelera y respeta el orden de las FK RESTRICT.
 */
export async function borrarUsuariosYRanchos(
	prisma: Prisma,
	usuarioIds: number[],
): Promise<void> {
	const ranchos = (
		await prisma.miembro.findMany({
			where: { usuarioId: { in: usuarioIds } },
			select: { organizacionId: true },
		})
	).map((m) => m.organizacionId);
	const ganados = `(SELECT gan_id FROM ganado WHERE gan_fkorganizacion = ANY($1))`;
	const insumos = `(SELECT ins_id FROM insumo WHERE ins_fkorganizacion = ANY($1))`;

	await prisma.$transaction([
		...[
			`aplicacion_sanitaria WHERE aps_fkganado IN ${ganados}`,
			`sesion_sanitaria WHERE ses_fkinsumo IN ${insumos}`,
			`tratamiento_medico WHERE trt_fkganado IN ${ganados}`,
			`evento_reproductivo WHERE evr_fkhembra IN ${ganados}`,
			`suministro_racion WHERE sum_fkinsumo IN ${insumos}`,
			"racion_alimentacion WHERE rac_fkorganizacion = ANY($1)",
			`movimiento_insumo WHERE mov_fkinsumo IN ${insumos}`,
			"gasto WHERE gas_fkorganizacion = ANY($1)",
			"transaccion WHERE trn_fkorganizacion = ANY($1)",
			"lote WHERE lot_fkorganizacion = ANY($1)",
			"plan_sanitario WHERE pln_fkorganizacion = ANY($1)",
			"notificacion WHERE not_fkorganizacion = ANY($1)",
			"ganado WHERE gan_fkorganizacion = ANY($1)",
			"terreno WHERE terr_fkorganizacion = ANY($1)",
			"propietario WHERE prop_fkorganizacion = ANY($1)",
			"veterinario WHERE vet_fkorganizacion = ANY($1)",
			"insumo WHERE ins_fkorganizacion = ANY($1)",
			"organizacion WHERE org_id = ANY($1)",
		].map((resto) => prisma.$executeRawUnsafe(`DELETE FROM ${resto}`, ranchos)),
		prisma.auditLog.deleteMany({ where: { usuarioId: { in: usuarioIds } } }),
		prisma.userPermission.deleteMany({ where: { userId: { in: usuarioIds } } }),
		prisma.userRole.deleteMany({ where: { userId: { in: usuarioIds } } }),
		prisma.user.deleteMany({ where: { id: { in: usuarioIds } } }),
	]);
}
