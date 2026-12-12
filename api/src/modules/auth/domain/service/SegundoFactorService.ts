/** Primitivas criptográficas del 2FA TOTP (RFC 6238). */
export interface SegundoFactorService {
	/** Secreto nuevo en base32 (160 bits). */
	generarSecreto(): string;
	/** URI otpauth:// para la app autenticadora (se muestra como QR). */
	uriOtpauth(secreto: string, cuenta: string): string;
	/**
	 * Comprueba un código de 6 dígitos con ±1 paso de 30 s de tolerancia.
	 * Devuelve el paso aceptado, o null si no vale o es <= `ultimoPaso` (ya usado).
	 */
	verificarCodigo(
		secreto: string,
		codigo: string,
		ultimoPaso: number | null,
	): number | null;
	cifrar(secreto: string): string;
	descifrar(cifrado: string): string;
	/** Códigos de recuperación de un solo uso, en claro (solo se muestran una vez). */
	generarCodigosRecuperacion(): string[];
	/** SHA-256 de un código de recuperación normalizado (sin guiones ni espacios, en mayúsculas). */
	hashCodigoRecuperacion(codigo: string): string;
}
