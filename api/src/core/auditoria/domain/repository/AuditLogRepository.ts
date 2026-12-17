import type { Pagination } from "@/core/shared/domain/Pagination";

export interface NuevoAuditLog {
	usuarioId: number;
	/** Rancho activo; null en operaciones de plataforma o de la propia cuenta. */
	organizacionId: number | null;
	metodo: string;
	ruta: string;
	estado: number;
	ip: string | null;
	requestId: string | null;
}

export interface AuditLogRegistro
	extends Omit<NuevoAuditLog, "usuarioId" | "organizacionId"> {
	id: number;
	fecha: Date;
	usuario: { id: number; nombre: string; email: string } | null;
}

export interface AuditLogFilters {
	page: number;
	limit: number;
	/** undefined = todos los ranchos (ADMIN de la plataforma). */
	organizacionId: number | undefined;
	usuarioId?: number;
	metodo?: string;
	ruta?: string;
	desde?: Date;
	hasta?: Date;
}

export interface UsoUsuario {
	usuario: { id: number; nombre: string; email: string; activo: boolean };
	/** Escrituras registradas desde `desde` */
	acciones: number;
	/** Módulos con más escrituras desde `desde`, de mayor a menor */
	modulos: Array<{ modulo: string; total: number }>;
	/** Última escritura registrada (sin límite de fecha) */
	ultimaActividad: Date | null;
	/** Último inicio o renovación de sesión */
	ultimoAcceso: Date | null;
}

export interface AuditLogRepository {
	registrar(entrada: NuevoAuditLog): Promise<void>;
	listar(filters: AuditLogFilters): Promise<Pagination<AuditLogRegistro>>;
	usoPorUsuario(desde: Date, organizacionId?: number): Promise<UsoUsuario[]>;
}
