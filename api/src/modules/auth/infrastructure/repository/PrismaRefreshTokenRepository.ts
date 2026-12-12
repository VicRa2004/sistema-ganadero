import { injectable } from "tsyringe";
import { prisma } from "@/core/config/prisma";
import type {
	ContextoSesion,
	RefreshTokenRepository,
	SesionActiva,
} from "../../domain/repository/RefreshTokenRepository";

@injectable()
export class PrismaRefreshTokenRepository implements RefreshTokenRepository {
	async create(
		data: {
			tokenHash: string;
			userId: number;
			expiresAt: Date;
		},
		contexto?: ContextoSesion,
	): Promise<void> {
		await prisma.refreshToken.create({
			data: {
				tokenHash: data.tokenHash,
				userId: data.userId,
				expiresAt: data.expiresAt,
				userAgent: contexto?.userAgent?.slice(0, 255) ?? null,
				ip: contexto?.ip?.slice(0, 64) ?? null,
			},
		});
	}

	async listarActivas(userId: number): Promise<SesionActiva[]> {
		const tokens = await prisma.refreshToken.findMany({
			where: { userId, revoked: false, expiresAt: { gt: new Date() } },
			orderBy: { createdAt: "desc" },
		});
		return tokens.map((t) => ({
			id: t.id,
			tokenHash: t.tokenHash,
			iniciadaEn: t.iniciadaEn,
			// Cada refresh rota el token: su creación es el último uso de la sesión
			ultimoUso: t.createdAt,
			expiresAt: t.expiresAt,
			userAgent: t.userAgent,
			ip: t.ip,
		}));
	}

	async revocarDeUsuario(id: number, userId: number): Promise<boolean> {
		// Se borra en vez de marcarse revocado: si ese dispositivo intenta renovar, recibe un 401
		// normal en lugar de disparar la detección de reuso (que cerraría todas las sesiones)
		const { count } = await prisma.refreshToken.deleteMany({
			where: { id, userId, revoked: false },
		});
		return count === 1;
	}

	async findValidByHash(
		tokenHash: string,
	): Promise<{ id: number; userId: number; expiresAt: Date } | null> {
		const record = await prisma.refreshToken.findUnique({
			where: {
				tokenHash,
				revoked: false,
				expiresAt: { gt: new Date() },
			},
		});

		if (!record) return null;

		return {
			id: record.id,
			userId: record.userId,
			expiresAt: record.expiresAt,
		};
	}

	async findByHash(tokenHash: string): Promise<{
		id: number;
		userId: number;
		expiresAt: Date;
		revoked: boolean;
	} | null> {
		const record = await prisma.refreshToken.findUnique({
			where: { tokenHash },
		});

		if (!record) return null;

		return {
			id: record.id,
			userId: record.userId,
			expiresAt: record.expiresAt,
			revoked: record.revoked,
		};
	}

	async rotate(
		currentId: number,
		next: { tokenHash: string; userId: number; expiresAt: Date },
	): Promise<boolean> {
		return prisma.$transaction(async (tx) => {
			// El updateMany condicionado garantiza que solo una petición concurrente gane
			const { count } = await tx.refreshToken.updateMany({
				where: { id: currentId, revoked: false },
				data: { revoked: true },
			});

			if (count !== 1) return false;

			// La sesión conserva su inicio, navegador e IP originales al rotar
			const actual = await tx.refreshToken.findUnique({
				where: { id: currentId },
				select: { iniciadaEn: true, userAgent: true, ip: true },
			});
			await tx.refreshToken.create({
				data: {
					tokenHash: next.tokenHash,
					userId: next.userId,
					expiresAt: next.expiresAt,
					iniciadaEn: actual?.iniciadaEn,
					userAgent: actual?.userAgent,
					ip: actual?.ip,
				},
			});
			return true;
		});
	}

	async revokeById(id: number): Promise<void> {
		await prisma.refreshToken.update({
			where: { id },
			data: { revoked: true },
		});
	}

	async revokeAllByUserId(userId: number): Promise<void> {
		await prisma.refreshToken.updateMany({
			where: { userId, revoked: false },
			data: { revoked: true },
		});
	}

	async deleteExpired(): Promise<void> {
		await prisma.refreshToken.deleteMany({
			where: { expiresAt: { lt: new Date() } },
		});
	}
}
