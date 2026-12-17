import { injectable } from "tsyringe";
import { db } from "@/core/config/transaction";
import type { Pagination } from "@/core/shared/domain/Pagination";
import type {
	AccesoUsuario,
	InvitacionRegistro,
	MiembroRegistro,
	NuevaInvitacion,
	OrganizacionRepository,
	RanchoDeUsuario,
	RanchoRegistro,
} from "../../domain/repository/OrganizacionRepository";
import type { RolMiembro } from "../../domain/RolMiembro";

const includeInvitacion = {
	organizacion: { select: { nombre: true } },
	creadaPor: { select: { name: true } },
} as const;

const toInvitacion = (r: {
	id: number;
	organizacionId: number;
	email: string;
	rol: RolMiembro;
	expiraEn: Date;
	organizacion: { nombre: string };
	creadaPor: { name: string };
}): InvitacionRegistro => ({
	id: r.id,
	organizacionId: r.organizacionId,
	organizacionNombre: r.organizacion.nombre,
	email: r.email,
	rol: r.rol,
	expiraEn: r.expiraEn,
	creadaPor: r.creadaPor.name,
});

const vigente = () => ({ usadaEn: null, expiraEn: { gt: new Date() } });

@injectable()
export class PrismaOrganizacionRepository implements OrganizacionRepository {
	async obtenerAcceso(usuarioId: number): Promise<AccesoUsuario | null> {
		const user = await db().user.findUnique({
			where: { id: usuarioId },
			select: {
				isActive: true,
				roles: { select: { role: { select: { name: true } } } },
				membresias: { select: { organizacionId: true } },
			},
		});
		if (!user) return null;
		return {
			activo: user.isActive,
			esAdminPlataforma: user.roles.some((r) => r.role.name === "ADMIN"),
			organizacionIds: user.membresias.map((m) => m.organizacionId),
		};
	}

	async listarDeUsuario(usuarioId: number): Promise<RanchoDeUsuario[]> {
		const miembros = await db().miembro.findMany({
			where: { usuarioId },
			orderBy: { organizacionId: "asc" },
			select: {
				rol: true,
				organizacion: { select: { id: true, nombre: true } },
			},
		});
		return miembros.map((m) => ({ ...m.organizacion, rol: m.rol }));
	}

	async listar({
		page,
		limit,
	}: {
		page: number;
		limit: number;
	}): Promise<Pagination<RanchoRegistro>> {
		const [rows, totalItems] = await Promise.all([
			db().organizacion.findMany({
				orderBy: { id: "desc" },
				skip: (page - 1) * limit,
				take: limit,
				include: {
					_count: { select: { miembros: true } },
					miembros: {
						where: { rol: "DUENO" },
						select: { usuario: { select: { name: true, email: true } } },
					},
				},
			}),
			db().organizacion.count(),
		]);
		return {
			data: rows.map((r) => ({
				id: r.id,
				nombre: r.nombre,
				createdAt: r.createdAt,
				totalMiembros: r._count.miembros,
				duenos: r.miembros.map((m) => ({
					nombre: m.usuario.name,
					email: m.usuario.email,
				})),
			})),
			page,
			totalItems,
			totalPages: Math.ceil(totalItems / limit),
		};
	}

	crear(nombre: string): Promise<{ id: number; nombre: string }> {
		return db().organizacion.create({
			data: { nombre },
			select: { id: true, nombre: true },
		});
	}

	async bloquear(organizacionId: number): Promise<void> {
		await db()
			.$queryRaw`SELECT org_id FROM organizacion WHERE org_id = ${organizacionId} FOR UPDATE`;
	}

	async listarMiembros(organizacionId: number): Promise<MiembroRegistro[]> {
		const miembros = await db().miembro.findMany({
			where: { organizacionId },
			orderBy: [{ rol: "asc" }, { usuarioId: "asc" }],
			include: {
				usuario: { select: { name: true, email: true, isActive: true } },
			},
		});
		return miembros.map((m) => ({
			usuarioId: m.usuarioId,
			nombre: m.usuario.name,
			email: m.usuario.email,
			activo: m.usuario.isActive,
			rol: m.rol,
			createdAt: m.createdAt,
		}));
	}

	async obtenerRol(
		organizacionId: number,
		usuarioId: number,
	): Promise<RolMiembro | null> {
		const miembro = await db().miembro.findUnique({
			where: { organizacionId_usuarioId: { organizacionId, usuarioId } },
			select: { rol: true },
		});
		return miembro?.rol ?? null;
	}

	contarDuenosActivos(organizacionId: number): Promise<number> {
		return db().miembro.count({
			where: { organizacionId, rol: "DUENO", usuario: { isActive: true } },
		});
	}

	async agregarMiembro(
		organizacionId: number,
		usuarioId: number,
		rol: RolMiembro,
	): Promise<void> {
		await db().miembro.create({ data: { organizacionId, usuarioId, rol } });
	}

	async cambiarRol(
		organizacionId: number,
		usuarioId: number,
		rol: RolMiembro,
	): Promise<void> {
		await db().miembro.update({
			where: { organizacionId_usuarioId: { organizacionId, usuarioId } },
			data: { rol },
		});
	}

	async eliminarMiembro(
		organizacionId: number,
		usuarioId: number,
	): Promise<void> {
		await db().miembro.delete({
			where: { organizacionId_usuarioId: { organizacionId, usuarioId } },
		});
	}

	async listarInvitaciones(
		organizacionId: number,
	): Promise<InvitacionRegistro[]> {
		const rows = await db().invitacion.findMany({
			where: { organizacionId, ...vigente() },
			orderBy: { id: "desc" },
			include: includeInvitacion,
		});
		return rows.map(toInvitacion);
	}

	async crearInvitacion(data: NuevaInvitacion): Promise<InvitacionRegistro> {
		return toInvitacion(
			await db().invitacion.create({ data, include: includeInvitacion }),
		);
	}

	async buscarInvitacionVigente(
		tokenHash: string,
	): Promise<InvitacionRegistro | null> {
		const row = await db().invitacion.findFirst({
			where: { tokenHash, ...vigente() },
			include: includeInvitacion,
		});
		return row ? toInvitacion(row) : null;
	}

	async consumirInvitacion(id: number): Promise<boolean> {
		// updateMany con las condiciones de validez: dos peticiones simultáneas no la usan dos veces
		const { count } = await db().invitacion.updateMany({
			where: { id, ...vigente() },
			data: { usadaEn: new Date() },
		});
		return count === 1;
	}

	async revocarInvitaciones(
		organizacionId: number,
		{
			id,
			email,
			creadaPorId,
		}: { id?: number; email?: string; creadaPorId?: number },
	): Promise<void> {
		await db().invitacion.deleteMany({
			where: {
				organizacionId,
				usadaEn: null,
				// Sin condiciones, OR: [] no casa con nada
				OR: [
					...(id !== undefined ? [{ id }] : []),
					...(email !== undefined
						? [{ email: { equals: email, mode: "insensitive" as const } }]
						: []),
					...(creadaPorId !== undefined ? [{ creadaPorId }] : []),
				],
			},
		});
	}
}
