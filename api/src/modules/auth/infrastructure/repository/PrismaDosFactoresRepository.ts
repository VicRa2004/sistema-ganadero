import { injectable } from "tsyringe";
import { prisma } from "@/core/config/prisma";
import type {
	DosFactoresRepository,
	EstadoDosFactores,
} from "../../domain/repository/DosFactoresRepository";

@injectable()
export class PrismaDosFactoresRepository implements DosFactoresRepository {
	async obtener(userId: number): Promise<EstadoDosFactores | null> {
		const user = await prisma.user.findUnique({
			where: { id: userId },
			select: { totpSecreto: true, totpActivado: true, totpUltimoPaso: true },
		});
		if (!user) return null;
		return {
			secretoCifrado: user.totpSecreto,
			activado: user.totpActivado,
			ultimoPaso: user.totpUltimoPaso,
		};
	}

	async guardarSecretoPendiente(
		userId: number,
		cifrado: string,
	): Promise<boolean> {
		const { count } = await prisma.user.updateMany({
			where: { id: userId, totpActivado: false },
			data: { totpSecreto: cifrado, totpUltimoPaso: null },
		});
		return count === 1;
	}

	async activar(
		userId: number,
		paso: number,
		codigosHash: string[],
	): Promise<boolean> {
		return prisma.$transaction(async (tx) => {
			// Condicionado: dos activaciones concurrentes no generan dos juegos de códigos
			const { count } = await tx.user.updateMany({
				where: { id: userId, totpActivado: false, totpSecreto: { not: null } },
				data: { totpActivado: true, totpUltimoPaso: paso },
			});
			if (count !== 1) return false;
			await tx.codigoRecuperacion.deleteMany({ where: { userId } });
			await tx.codigoRecuperacion.createMany({
				data: codigosHash.map((codigoHash) => ({ userId, codigoHash })),
			});
			return true;
		});
	}

	async registrarPaso(userId: number, paso: number): Promise<boolean> {
		const { count } = await prisma.user.updateMany({
			where: {
				id: userId,
				OR: [{ totpUltimoPaso: null }, { totpUltimoPaso: { lt: paso } }],
			},
			data: { totpUltimoPaso: paso },
		});
		return count === 1;
	}

	async consumirCodigoRecuperacion(
		userId: number,
		codigoHash: string,
	): Promise<boolean> {
		const { count } = await prisma.codigoRecuperacion.updateMany({
			where: { userId, codigoHash, usadoEn: null },
			data: { usadoEn: new Date() },
		});
		return count === 1;
	}

	contarCodigosRestantes(userId: number): Promise<number> {
		return prisma.codigoRecuperacion.count({
			where: { userId, usadoEn: null },
		});
	}
}
