import { injectable } from "tsyringe";
import { prisma } from "@/core/config/prisma";
import { type Actor, usuarioIdDeFiltro } from "@/core/shared/domain/Actor";
import { Prisma } from "@/generated/prisma/client";
import type { Poligono } from "../../domain/Poligono";
import type {
	RotacionTerrenoDto,
	RotacionTerrenosQuery,
} from "../../application/queries/RotacionTerrenosQuery";

const DIA_MS = 86_400_000;

@injectable()
export class PrismaRotacionTerrenosQuery implements RotacionTerrenosQuery {
	public async listar(actor: Actor): Promise<RotacionTerrenoDto[]> {
		const usuarioId = usuarioIdDeFiltro(actor);
		const filtro =
			usuarioId !== undefined
				? Prisma.sql`AND t."terr_fkusuario" = ${usuarioId}`
				: Prisma.empty;

		// Ocupado desde: la llegada más antigua de los animales presentes (último traslado o alta).
		// En descanso desde: la última salida (traslado de origen o baja de un animal que estaba ahí).
		const rows = await prisma.$queryRaw<
			Array<{
				id: number;
				nombre: string;
				extension: number;
				capacidad: number;
				poligono: Poligono | null;
				cabezas: bigint;
				ocupado_desde: Date | null;
				descanso_desde: Date | null;
			}>
		>`
			SELECT
				t."terr_id" AS id,
				t."terr_nombre" AS nombre,
				t."terr_extension" AS extension,
				t."terr_capacidad_max" AS capacidad,
				t."terr_poligono" AS poligono,
				(SELECT COUNT(*) FROM "ganado" g
					WHERE g."gan_fkterreno" = t."terr_id" AND g."deleted_at" IS NULL AND g."gan_fecha_baja" IS NULL
				) AS cabezas,
				(SELECT MIN(COALESCE(
						(SELECT MAX(h."tra_fecha") FROM "historial_traslado" h
							WHERE h."tra_fkganado" = g."gan_id" AND h."tra_fkterreno_destino" = t."terr_id"),
						g."created_at"))
					FROM "ganado" g
					WHERE g."gan_fkterreno" = t."terr_id" AND g."deleted_at" IS NULL AND g."gan_fecha_baja" IS NULL
				) AS ocupado_desde,
				GREATEST(
					(SELECT MAX(h."tra_fecha") FROM "historial_traslado" h WHERE h."tra_fkterreno_origen" = t."terr_id"),
					(SELECT MAX(g."gan_fecha_baja") FROM "ganado" g WHERE g."gan_fkterreno" = t."terr_id")
				) AS descanso_desde
			FROM "terreno" t
			WHERE t."deleted_at" IS NULL ${filtro}
			ORDER BY t."terr_nombre"
		`;

		const ahora = Date.now();
		return rows.map((r) => {
			const cabezas = Number(r.cabezas);
			const desde = cabezas > 0 ? r.ocupado_desde : r.descanso_desde;
			return {
				id: r.id,
				nombre: r.nombre,
				extensionHectareas: r.extension,
				capacidadMaxima: r.capacidad,
				poligono: r.poligono,
				cabezas,
				estado: cabezas > 0 ? "OCUPADO" : "DESCANSO",
				desde: desde ? desde.toISOString() : null,
				dias: desde ? Math.floor((ahora - desde.getTime()) / DIA_MS) : null,
			};
		});
	}
}
