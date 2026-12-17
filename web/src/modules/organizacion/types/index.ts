export const ROLES_MIEMBRO = ["DUENO", "ADMIN", "MIEMBRO"] as const;
export type RolMiembro = (typeof ROLES_MIEMBRO)[number];

export const ETIQUETA_ROL: Record<RolMiembro, string> = {
	DUENO: "Dueño",
	ADMIN: "Administrador",
	MIEMBRO: "Miembro",
};

/** Roles que puede otorgar o modificar: solo un dueño toca a otro dueño. */
export function rolesGestionables(miRol?: RolMiembro): readonly RolMiembro[] {
	if (miRol === "DUENO") return ROLES_MIEMBRO;
	return miRol === "ADMIN" ? ["ADMIN", "MIEMBRO"] : [];
}

export interface MiRanchoDto {
	id: number;
	nombre: string;
	rol: RolMiembro;
}

export interface RanchoDto {
	id: number;
	nombre: string;
	createdAt: string;
	totalMiembros: number;
	duenos: { nombre: string; email: string }[];
}

export interface CrearRanchoInput {
	nombre: string;
	dueno: { nombre: string; email: string };
}

export interface MiembroDto {
	usuarioId: number;
	nombre: string;
	email: string;
	activo: boolean;
	rol: RolMiembro;
	createdAt: string;
}

export interface InvitacionDto {
	id: number;
	email: string;
	rol: RolMiembro;
	expiraEn: string;
	creadaPor: string;
}

/** Lo que ve quien abre el enlace del correo. */
export interface InvitacionPublicaDto {
	rancho: string;
	email: string;
	rol: RolMiembro;
	tieneCuenta: boolean;
}
