/** Navegador e IP desde los que se inició la sesión. */
export interface ContextoSesion {
	userAgent?: string | null;
	ip?: string | null;
}

/** Sesión activa: su refresh token vigente (cambia de id al rotar). */
export interface SesionActiva {
	id: number;
	tokenHash: string;
	iniciadaEn: Date;
	ultimoUso: Date;
	expiresAt: Date;
	userAgent: string | null;
	ip: string | null;
}

/**
 * Contrato de repositorio para la gestión de Refresh Tokens.
 * Define las operaciones de persistencia sin acoplarse a la infraestructura.
 */
export interface RefreshTokenRepository {
	/**
	 * Persiste un nuevo refresh token (hash) asociado a un usuario.
	 */
	create(
		data: {
			tokenHash: string;
			userId: number;
			expiresAt: Date;
		},
		contexto?: ContextoSesion,
	): Promise<void>;

	/**
	 * Busca un refresh token activo (no revocado y no expirado) por su hash.
	 * @returns Los datos del token o null si no existe / está inválido.
	 */
	findValidByHash(
		tokenHash: string,
	): Promise<{ id: number; userId: number; expiresAt: Date } | null>;

	/**
	 * Busca un refresh token por su hash sin filtrar por estado (activo, revocado o expirado).
	 * Permite detectar el reuso de un token ya revocado.
	 */
	findByHash(tokenHash: string): Promise<{
		id: number;
		userId: number;
		expiresAt: Date;
		revoked: boolean;
	} | null>;

	/**
	 * Rota un token de forma atómica: revoca el actual solo si sigue activo y crea el nuevo
	 * en la misma transacción.
	 * @returns false si el token ya estaba revocado (otra petición lo usó antes); en ese caso
	 * no se crea el nuevo.
	 */
	rotate(
		currentId: number,
		next: { tokenHash: string; userId: number; expiresAt: Date },
	): Promise<boolean>;

	/** Sesiones activas (tokens no revocados ni expirados) del usuario, la más reciente primero. */
	listarActivas(userId: number): Promise<SesionActiva[]>;

	/**
	 * Cierra la sesión `id` solo si es del usuario y sigue activa. Su token deja de existir,
	 * así que no cuenta como reuso si el dispositivo intenta renovarlo.
	 */
	revocarDeUsuario(id: number, userId: number): Promise<boolean>;

	/**
	 * Revoca un token específico por su ID.
	 */
	revokeById(id: number): Promise<void>;

	/**
	 * Revoca todos los refresh tokens de un usuario (logout global / compromiso de cuenta).
	 */
	revokeAllByUserId(userId: number): Promise<void>;

	/**
	 * Elimina los tokens expirados (limpieza periódica). Los revocados se conservan hasta
	 * que expiran para poder detectar su reuso.
	 */
	deleteExpired(): Promise<void>;
}
