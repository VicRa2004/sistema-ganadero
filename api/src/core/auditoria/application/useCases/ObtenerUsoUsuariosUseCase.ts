import { inject, injectable } from "tsyringe";
import type { AuditLogRepository } from "../../domain/repository/AuditLogRepository";

export interface UsoUsuarioOutputDto {
	usuario: { id: number; nombre: string; email: string; activo: boolean };
	acciones: number;
	modulos: Array<{ modulo: string; total: number }>;
	ultimaActividad: string | null;
	ultimoAcceso: string | null;
}

const DIA_MS = 24 * 60 * 60 * 1000;

@injectable()
export class ObtenerUsoUsuariosUseCase {
	constructor(
		@inject("AuditLogRepository")
		private readonly repository: AuditLogRepository,
	) {}

	public async run(
		dias: number,
		ahora = new Date(),
	): Promise<UsoUsuarioOutputDto[]> {
		const desde = new Date(ahora.getTime() - dias * DIA_MS);
		const uso = await this.repository.usoPorUsuario(desde);
		return uso
			.map((u) => ({
				...u,
				ultimaActividad: u.ultimaActividad?.toISOString() ?? null,
				ultimoAcceso: u.ultimoAcceso?.toISOString() ?? null,
			}))
			.sort((a, b) => b.acciones - a.acciones);
	}
}
