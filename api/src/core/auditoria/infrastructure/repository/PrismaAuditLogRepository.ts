import { injectable } from "tsyringe";
import { prisma } from "@/core/config/prisma";
import type { Pagination } from "@/core/shared/domain/Pagination";
import { Prisma } from "@/generated/prisma/client";
import type {
	AuditLogFilters,
	AuditLogRegistro,
	AuditLogRepository,
	NuevoAuditLog,
	UsoUsuario,
} from "../../domain/repository/AuditLogRepository";

@injectable()
export class PrismaAuditLogRepository implements AuditLogRepository {
	async registrar(entrada: NuevoAuditLog): Promise<void> {
		await prisma.auditLog.create({ data: entrada });
	}

	async listar(
		filters: AuditLogFilters,
	): Promise<Pagination<AuditLogRegistro>> {
		const {
			page,
			limit,
			organizacionId,
			usuarioId,
			metodo,
			ruta,
			desde,
			hasta,
		} = filters;
		const where = {
			...(organizacionId !== undefined && { organizacionId }),
			...(usuarioId && { usuarioId }),
			...(metodo && { metodo }),
			...(ruta && { ruta: { contains: ruta } }),
			...((desde || hasta) && { fecha: { gte: desde, lte: hasta } }),
		};

		const [rows, totalItems] = await prisma.$transaction([
			prisma.auditLog.findMany({
				where,
				orderBy: [{ fecha: "desc" }, { id: "desc" }],
				skip: (page - 1) * limit,
				take: limit,
				include: {
					usuario: { select: { id: true, name: true, email: true } },
				},
			}),
			prisma.auditLog.count({ where }),
		]);

		return {
			data: rows.map(
				({ usuario, usuarioId: _u, organizacionId: _o, ...r }) => ({
					...r,
					usuario: usuario
						? { id: usuario.id, nombre: usuario.name, email: usuario.email }
						: null,
				}),
			),
			page,
			totalItems,
			totalPages: Math.ceil(totalItems / limit),
		};
	}

	async usoPorUsuario(
		desde: Date,
		organizacionId?: number,
	): Promise<UsoUsuario[]> {
		const [usuarios, ultimas, porModulo] = await Promise.all([
			prisma.user.findMany({
				where:
					organizacionId !== undefined
						? { membresias: { some: { organizacionId } } }
						: {},
				orderBy: { name: "asc" },
				select: {
					id: true,
					name: true,
					email: true,
					isActive: true,
					refreshTokens: {
						orderBy: { createdAt: "desc" },
						take: 1,
						select: { createdAt: true },
					},
				},
			}),
			prisma.auditLog.groupBy({
				by: ["usuarioId"],
				where: {
					usuarioId: { not: null },
					...(organizacionId !== undefined && { organizacionId }),
				},
				_max: { fecha: true },
			}),
			// La ruta es /api/<modulo>/...: el tercer segmento identifica el módulo
			prisma.$queryRaw<
				Array<{ usuarioId: number; modulo: string; total: number }>
			>`
				SELECT aud_fkusuario AS "usuarioId",
					split_part(aud_ruta, '/', 3) AS modulo,
					count(*)::int AS total
				FROM audit_log
				WHERE aud_fkusuario IS NOT NULL AND aud_fecha >= ${desde}
					${organizacionId !== undefined ? Prisma.sql`AND aud_fkorganizacion = ${organizacionId}` : Prisma.empty}
				GROUP BY 1, 2
				ORDER BY total DESC`,
		]);

		const ultimaPorUsuario = new Map(
			ultimas.map((u) => [u.usuarioId, u._max.fecha]),
		);
		const modulosPorUsuario = new Map<number, UsoUsuario["modulos"]>();
		for (const { usuarioId, modulo, total } of porModulo) {
			const lista = modulosPorUsuario.get(usuarioId) ?? [];
			lista.push({ modulo, total });
			modulosPorUsuario.set(usuarioId, lista);
		}

		return usuarios.map((u) => {
			const modulos = modulosPorUsuario.get(u.id) ?? [];
			return {
				usuario: {
					id: u.id,
					nombre: u.name,
					email: u.email,
					activo: u.isActive,
				},
				acciones: modulos.reduce((suma, m) => suma + m.total, 0),
				modulos,
				ultimaActividad: ultimaPorUsuario.get(u.id) ?? null,
				ultimoAcceso: u.refreshTokens[0]?.createdAt ?? null,
			};
		});
	}
}
