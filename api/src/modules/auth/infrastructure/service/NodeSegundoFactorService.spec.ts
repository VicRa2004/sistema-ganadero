import { describe, expect, it } from "bun:test";
import {
	base32Decode,
	base32Encode,
	hotp,
	NodeSegundoFactorService,
} from "./NodeSegundoFactorService";

// Secreto de los vectores de prueba del RFC 6238 (SHA-1)
const SECRETO_RFC = base32Encode(Buffer.from("12345678901234567890"));

const servicioEn = (segundos: number) => {
	const s = new NodeSegundoFactorService();
	s.ahora = () => segundos * 1000;
	return s;
};

describe("NodeSegundoFactorService", () => {
	it("cumple los vectores del RFC 6238 (últimos 6 dígitos)", () => {
		const clave = base32Decode(SECRETO_RFC);
		expect(hotp(clave, Math.floor(59 / 30))).toBe("287082");
		expect(hotp(clave, Math.floor(1111111109 / 30))).toBe("081804");
		expect(hotp(clave, Math.floor(1234567890 / 30))).toBe("005924");
	});

	it("acepta ±1 paso de desfase y nada más", () => {
		const t = 1234567890;
		const paso = Math.floor(t / 30);
		const codigo = "005924";
		expect(servicioEn(t).verificarCodigo(SECRETO_RFC, codigo, null)).toBe(paso);
		expect(servicioEn(t + 30).verificarCodigo(SECRETO_RFC, codigo, null)).toBe(
			paso,
		);
		expect(servicioEn(t - 30).verificarCodigo(SECRETO_RFC, codigo, null)).toBe(
			paso,
		);
		expect(
			servicioEn(t + 60).verificarCodigo(SECRETO_RFC, codigo, null),
		).toBeNull();
		expect(
			servicioEn(t - 60).verificarCodigo(SECRETO_RFC, codigo, null),
		).toBeNull();
	});

	it("rechaza un código ya usado (paso <= último aceptado) y formatos inválidos", () => {
		const t = 1234567890;
		const paso = Math.floor(t / 30);
		const s = servicioEn(t);
		expect(s.verificarCodigo(SECRETO_RFC, "005924", paso)).toBeNull();
		expect(s.verificarCodigo(SECRETO_RFC, "005924", paso - 1)).toBe(paso);
		expect(s.verificarCodigo(SECRETO_RFC, "5924", null)).toBeNull();
		expect(s.verificarCodigo(SECRETO_RFC, "abcdef", null)).toBeNull();
	});

	it("base32 ida y vuelta y secretos de 160 bits", () => {
		const s = new NodeSegundoFactorService();
		const secreto = s.generarSecreto();
		expect(secreto).toMatch(/^[A-Z2-7]{32}$/);
		expect(base32Encode(base32Decode(secreto))).toBe(secreto);
	});

	it("cifra con AES-GCM: IV aleatorio, descifra y detecta manipulación", () => {
		const s = new NodeSegundoFactorService();
		const a = s.cifrar(SECRETO_RFC);
		const b = s.cifrar(SECRETO_RFC);
		expect(a).not.toBe(b);
		expect(a).not.toContain(SECRETO_RFC);
		expect(s.descifrar(a)).toBe(SECRETO_RFC);

		const [v, iv, tag, ct] = a.split(":");
		const ctAlterado = Buffer.from(ct as string, "base64");
		ctAlterado[0] = (ctAlterado[0] as number) ^ 1;
		expect(() =>
			s.descifrar([v, iv, tag, ctAlterado.toString("base64")].join(":")),
		).toThrow();
	});

	it("genera 10 códigos de recuperación distintos y su hash ignora guiones y mayúsculas", () => {
		const s = new NodeSegundoFactorService();
		const codigos = s.generarCodigosRecuperacion();
		expect(codigos).toHaveLength(10);
		expect(new Set(codigos).size).toBe(10);
		for (const c of codigos) expect(c).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);

		const [primero] = codigos as [string];
		expect(
			s.hashCodigoRecuperacion(primero.toLowerCase().replace("-", " ")),
		).toBe(s.hashCodigoRecuperacion(primero));
		expect(s.hashCodigoRecuperacion(primero)).toMatch(/^[a-f0-9]{64}$/);
	});

	it("la URI otpauth lleva emisor, cuenta y secreto", () => {
		const uri = new NodeSegundoFactorService().uriOtpauth(
			"ABC",
			"ana@test.com",
		);
		expect(uri).toStartWith(
			"otpauth://totp/Sistema%20Ganadero%3Aana%40test.com?",
		);
		expect(uri).toContain("secret=ABC");
		expect(uri).toContain("issuer=Sistema+Ganadero");
	});
});
