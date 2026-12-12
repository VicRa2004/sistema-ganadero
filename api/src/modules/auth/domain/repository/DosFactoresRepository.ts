export interface EstadoDosFactores {
	/** Secreto cifrado; puede existir sin activar (configuración pendiente). */
	secretoCifrado: string | null;
	activado: boolean;
	ultimoPaso: number | null;
}

/** Persistencia del 2FA TOTP de un usuario y sus códigos de recuperación. */
export interface DosFactoresRepository {
	obtener(userId: number): Promise<EstadoDosFactores | null>;
	/** Guarda un secreto pendiente; no toca uno ya activado. Devuelve false si estaba activado. */
	guardarSecretoPendiente(userId: number, cifrado: string): Promise<boolean>;
	/** Activa el 2FA y reemplaza los códigos de recuperación (atómico). */
	activar(
		userId: number,
		paso: number,
		codigosHash: string[],
	): Promise<boolean>;
	/** Marca `paso` como usado solo si es posterior al último aceptado (atómico, anti-reuso). */
	registrarPaso(userId: number, paso: number): Promise<boolean>;
	/** Consume un código de recuperación sin usar (atómico). */
	consumirCodigoRecuperacion(
		userId: number,
		codigoHash: string,
	): Promise<boolean>;
	contarCodigosRestantes(userId: number): Promise<number>;
}
