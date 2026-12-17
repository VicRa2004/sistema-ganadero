import type { Pagination } from "@/core/shared/domain/Pagination";
import type { RolMiembro } from "../RolMiembro";

/** Lo que se comprueba en la BD en cada petición: nunca se confía en el JWT ni en el cliente. */
export interface AccesoUsuario {
	activo: boolean;
	esAdminPlataforma: boolean;
	organizacionIds: number[];
}

export interface RanchoDeUsuario {
	id: number;
	nombre: string;
	rol: RolMiembro;
}

export interface RanchoRegistro {
	id: number;
	nombre: string;
	createdAt: Date;
	totalMiembros: number;
	duenos: Array<{ nombre: string; email: string }>;
}

export interface MiembroRegistro {
	usuarioId: number;
	nombre: string;
	email: string;
	activo: boolean;
	rol: RolMiembro;
	createdAt: Date;
}

export interface NuevaInvitacion {
	organizacionId: number;
	email: string;
	rol: RolMiembro;
	tokenHash: string;
	expiraEn: Date;
	creadaPorId: number;
}

export interface InvitacionRegistro {
	id: number;
	organizacionId: number;
	organizacionNombre: string;
	email: string;
	rol: RolMiembro;
	expiraEn: Date;
	creadaPor: string;
}

export interface OrganizacionRepository {
	/** null si la cuenta no existe. */
	obtenerAcceso(usuarioId: number): Promise<AccesoUsuario | null>;
	listarDeUsuario(usuarioId: number): Promise<RanchoDeUsuario[]>;
	listar(filters: {
		page: number;
		limit: number;
	}): Promise<Pagination<RanchoRegistro>>;
	crear(nombre: string): Promise<{ id: number; nombre: string }>;
	/** Bloquea el rancho hasta el fin de la transacción: serializa los cambios de miembros. */
	bloquear(organizacionId: number): Promise<void>;

	listarMiembros(organizacionId: number): Promise<MiembroRegistro[]>;
	obtenerRol(
		organizacionId: number,
		usuarioId: number,
	): Promise<RolMiembro | null>;
	contarDuenosActivos(organizacionId: number): Promise<number>;
	agregarMiembro(
		organizacionId: number,
		usuarioId: number,
		rol: RolMiembro,
	): Promise<void>;
	cambiarRol(
		organizacionId: number,
		usuarioId: number,
		rol: RolMiembro,
	): Promise<void>;
	eliminarMiembro(organizacionId: number, usuarioId: number): Promise<void>;

	/** Solo las pendientes y sin caducar. */
	listarInvitaciones(organizacionId: number): Promise<InvitacionRegistro[]>;
	crearInvitacion(invitacion: NuevaInvitacion): Promise<InvitacionRegistro>;
	buscarInvitacionVigente(
		tokenHash: string,
	): Promise<InvitacionRegistro | null>;
	/** Marca la invitación como usada si sigue vigente (atómico). Devuelve si lo consiguió. */
	consumirInvitacion(id: number): Promise<boolean>;
	/** Borra las invitaciones pendientes del rancho que cumplan alguna de las condiciones. */
	revocarInvitaciones(
		organizacionId: number,
		condicion: { id?: number; email?: string; creadaPorId?: number },
	): Promise<void>;
}
