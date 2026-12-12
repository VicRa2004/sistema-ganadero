import crypto from "node:crypto";
import { injectable } from "tsyringe";
import { env } from "@/core/config/env";
import type { SegundoFactorService } from "../../domain/service/SegundoFactorService";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PASO_SEGUNDOS = 30;
const DIGITOS = 6;
/** Pasos aceptados alrededor del actual: ±30 s para desfases de reloj, no más. */
const VENTANA = 1;
const EMISOR = "Sistema Ganadero";
const NUM_CODIGOS_RECUPERACION = 10;
/** Sin 0/O/1/I para que los códigos se copien sin errores. */
const ALFABETO_CODIGOS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function base32Encode(buf: Buffer): string {
	let bits = 0;
	let valor = 0;
	let salida = "";
	for (const byte of buf) {
		valor = (valor << 8) | byte;
		bits += 8;
		while (bits >= 5) {
			salida += BASE32[(valor >>> (bits - 5)) & 31];
			bits -= 5;
		}
	}
	if (bits > 0) salida += BASE32[(valor << (5 - bits)) & 31];
	return salida;
}

export function base32Decode(texto: string): Buffer {
	let bits = 0;
	let valor = 0;
	const bytes: number[] = [];
	for (const c of texto.replace(/=+$/, "").toUpperCase()) {
		const i = BASE32.indexOf(c);
		if (i < 0) throw new Error("Secreto base32 inválido");
		valor = (valor << 5) | i;
		bits += 5;
		if (bits >= 8) {
			bytes.push((valor >>> (bits - 8)) & 255);
			bits -= 8;
		}
	}
	return Buffer.from(bytes);
}

/** HOTP (RFC 4226) con HMAC-SHA1, como esperan las apps autenticadoras. */
export function hotp(secreto: Buffer, contador: number): string {
	const msg = Buffer.alloc(8);
	msg.writeBigUInt64BE(BigInt(contador));
	const hmac = crypto.createHmac("sha1", secreto).update(msg).digest();
	const offset = (hmac[hmac.length - 1] as number) & 0xf;
	const num = hmac.readUInt32BE(offset) & 0x7fffffff;
	return (num % 10 ** DIGITOS).toString().padStart(DIGITOS, "0");
}

function claveCifrado(): Buffer {
	return env.TOTP_ENCRYPTION_KEY
		? Buffer.from(env.TOTP_ENCRYPTION_KEY, "hex")
		: // Solo fuera de producción (env.ts la exige en prod)
			crypto.createHash("sha256").update(`totp-key:${env.JWT_SECRET}`).digest();
}

@injectable()
export class NodeSegundoFactorService implements SegundoFactorService {
	/** Reloj inyectable en tests. */
	ahora: () => number = Date.now;

	generarSecreto(): string {
		return base32Encode(crypto.randomBytes(20));
	}

	uriOtpauth(secreto: string, cuenta: string): string {
		const etiqueta = encodeURIComponent(`${EMISOR}:${cuenta}`);
		const params = new URLSearchParams({
			secret: secreto,
			issuer: EMISOR,
			algorithm: "SHA1",
			digits: String(DIGITOS),
			period: String(PASO_SEGUNDOS),
		});
		return `otpauth://totp/${etiqueta}?${params}`;
	}

	verificarCodigo(
		secreto: string,
		codigo: string,
		ultimoPaso: number | null,
	): number | null {
		if (!/^\d{6}$/.test(codigo)) return null;
		const clave = base32Decode(secreto);
		const actual = Math.floor(this.ahora() / 1000 / PASO_SEGUNDOS);
		for (let delta = -VENTANA; delta <= VENTANA; delta++) {
			const paso = actual + delta;
			if (ultimoPaso !== null && paso <= ultimoPaso) continue;
			if (
				crypto.timingSafeEqual(
					Buffer.from(hotp(clave, paso)),
					Buffer.from(codigo),
				)
			) {
				return paso;
			}
		}
		return null;
	}

	cifrar(secreto: string): string {
		const iv = crypto.randomBytes(12);
		const cipher = crypto.createCipheriv("aes-256-gcm", claveCifrado(), iv);
		const ct = Buffer.concat([cipher.update(secreto, "utf8"), cipher.final()]);
		return [
			"v1",
			iv.toString("base64"),
			cipher.getAuthTag().toString("base64"),
			ct.toString("base64"),
		].join(":");
	}

	descifrar(cifrado: string): string {
		const [version, iv, tag, ct] = cifrado.split(":");
		if (version !== "v1" || !iv || !tag || !ct) {
			throw new Error("Formato de secreto TOTP desconocido");
		}
		const decipher = crypto.createDecipheriv(
			"aes-256-gcm",
			claveCifrado(),
			Buffer.from(iv, "base64"),
		);
		decipher.setAuthTag(Buffer.from(tag, "base64"));
		return Buffer.concat([
			decipher.update(Buffer.from(ct, "base64")),
			decipher.final(),
		]).toString("utf8");
	}

	generarCodigosRecuperacion(): string[] {
		return Array.from({ length: NUM_CODIGOS_RECUPERACION }, () => {
			// 10 caracteres de 32 símbolos = 50 bits; con el bloqueo por intentos basta
			const chars = Array.from(
				crypto.randomBytes(10),
				(b) => ALFABETO_CODIGOS[b & 31],
			).join("");
			return `${chars.slice(0, 5)}-${chars.slice(5)}`;
		});
	}

	hashCodigoRecuperacion(codigo: string): string {
		const normalizado = codigo.replace(/[\s-]/g, "").toUpperCase();
		return crypto.createHash("sha256").update(normalizado).digest("hex");
	}
}
