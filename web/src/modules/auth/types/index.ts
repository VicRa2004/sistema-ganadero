export interface UserDto {
	id: number;
	name: string;
	email: string;
	role: string;
	isActive: boolean;
}

export interface AuthResponse {
	accessToken: string;
	user: UserDto;
}

export interface PermissionDto {
	id: number;
	resource: string;
	action: string;
}

/** Contraseña correcta pero falta el segundo factor (verificar) o activarlo (configurar, ADMIN). */
export interface DesafioDosFactores {
	requiere2fa: "verificar" | "configurar";
	tokenDesafio: string;
}

export type LoginResponse = AuthResponse | DesafioDosFactores;

export interface ConfiguracionDosFactores {
	secreto: string;
	otpauthUri: string;
}

export interface ActivacionDosFactores {
	/** Solo se muestran una vez */
	codigosRecuperacion: string[];
	/** Presentes si se activó durante el login */
	accessToken?: string;
	user?: UserDto;
}

export interface EstadoDosFactores {
	activado: boolean;
	codigosRestantes: number;
}

export interface SesionDto {
	id: number;
	iniciadaEn: string;
	ultimoUso: string;
	expiraEn: string;
	userAgent: string | null;
	ip: string | null;
	actual: boolean;
}
