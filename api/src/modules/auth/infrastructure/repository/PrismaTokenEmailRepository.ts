import { injectable } from "tsyringe";
import { prisma } from "@/core/config/prisma";
import type {
	TipoTokenEmail,
	TokenEmailRepository,
} from "../../domain/repository/TokenEmailRepository";

@injectable()
export class PrismaTokenEmailRepository implements TokenEmailRepository {
	async crear(
		userId: number,
		tipo: TipoTokenEmail,
		tokenHash: string,
		expiraEn: Date,
	): Promise<void> {
		const ahora = new Date();
		await prisma.$transaction([
			prisma.tokenEmail.updateMany({
				where: { userId, tipo, usadoEn: null },
				data: { usadoEn: ahora },
			}),
			prisma.tokenEmail.create({ data: { userId, tipo, tokenHash, expiraEn } }),
		]);
	}

	async consumir(
		tokenHash: string,
		tipo: TipoTokenEmail,
	): Promise<number | null> {
		const ahora = new Date();
		// updateMany con las condiciones de validez: dos peticiones simultáneas no lo usan dos veces
		const { count } = await prisma.tokenEmail.updateMany({
			where: { tokenHash, tipo, usadoEn: null, expiraEn: { gt: ahora } },
			data: { usadoEn: ahora },
		});
		if (count === 0) return null;
		const token = await prisma.tokenEmail.findUnique({
			where: { tokenHash },
			select: { userId: true },
		});
		return token?.userId ?? null;
	}

	async estaVerificado(userId: number): Promise<boolean> {
		const user = await prisma.user.findUnique({
			where: { id: userId },
			select: { emailVerificado: true },
		});
		return user?.emailVerificado ?? false;
	}

	async marcarVerificado(userId: number, verificado: boolean): Promise<void> {
		await prisma.user.update({
			where: { id: userId },
			data: { emailVerificado: verificado },
		});
	}

	async deleteExpired(): Promise<number> {
		const ahora = new Date();
		const hace7Dias = new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000);
		const { count } = await prisma.tokenEmail.deleteMany({
			where: {
				OR: [{ expiraEn: { lt: ahora } }, { usadoEn: { lt: hace7Dias } }],
			},
		});
		return count;
	}
}
