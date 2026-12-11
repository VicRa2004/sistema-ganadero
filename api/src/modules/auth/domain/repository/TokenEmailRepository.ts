export type TipoTokenEmail = "VERIFICACION" | "RECUPERACION";

/** Enlaces de un solo uso enviados por correo y estado de verificación del email. */
export interface TokenEmailRepository {
	/** Guarda el hash del token e invalida los anteriores del mismo tipo para ese usuario. */
	crear(
		userId: number,
		tipo: TipoTokenEmail,
		tokenHash: string,
		expiraEn: Date,
	): Promise<void>;
	/** Marca el token como usado si es válido (atómico). Devuelve el userId o null. */
	consumir(tokenHash: string, tipo: TipoTokenEmail): Promise<number | null>;
	estaVerificado(userId: number): Promise<boolean>;
	marcarVerificado(userId: number, verificado: boolean): Promise<void>;
	deleteExpired?(): Promise<number>;
}
