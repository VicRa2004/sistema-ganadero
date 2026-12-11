import { describe, expect, it, mock } from "bun:test";
import { S3ImageStorageService } from "./S3ImageStorageService";

describe("S3ImageStorageService · validación de rutas", () => {
	it("rechaza path traversal, carpetas fuera de la allowlist y caracteres inválidos", () => {
		const service = new S3ImageStorageService();
		const presignMock = mock(() => "https://cdn.ejemplo.com/firmada");
		(service as unknown as { client: { presign: typeof presignMock } }).client =
			{ presign: presignMock };

		const invalidas = [
			"/uploads/../etc/passwd",
			"/uploads/ganados/../secreto.webp",
			"/uploads/privado/archivo.webp",
			"/uploads/ganados/sub/archivo.webp",
			"/uploads/ganados/archivo\\malo.webp",
			"/uploads/ganados/archivo\0.webp",
			"/uploads/ganados/con espacio.webp",
			"/otra-ruta/ganados/foto.webp",
			"",
		];

		for (const ruta of invalidas) {
			expect(service.urlDe(ruta)).toBeNull();
		}
		expect(presignMock).not.toHaveBeenCalled();
	});

	it("acepta rutas válidas dentro de carpetas permitidas", () => {
		const service = new S3ImageStorageService();
		const presignMock = mock((key: string) => `https://s3.ejemplo.com/${key}`);
		(service as unknown as { client: { presign: typeof presignMock } }).client =
			{ presign: presignMock };

		const url = service.urlDe("/uploads/ganados/foto-123.webp");

		expect(url).toBe("https://s3.ejemplo.com/ganados/foto-123.webp");
		expect(presignMock).toHaveBeenCalledWith("ganados/foto-123.webp", {
			expiresIn: 3600,
		});
	});
});
