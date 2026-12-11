import { useCallback, useState } from "react";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { api } from "@/config/axios";
import { formatApiError } from "@/lib/utils";

async function extraerErrorBlob(error: unknown): Promise<string> {
	if (isAxiosError(error) && error.response?.data instanceof Blob) {
		try {
			const texto = await error.response.data.text();
			const json = JSON.parse(texto) as {
				error?: string | { message?: string };
				message?: string;
			};
			if (typeof json.error === "string") return json.error;
			if (typeof json.error?.message === "string") return json.error.message;
			if (typeof json.message === "string") return json.message;
		} catch {
			// Si no es JSON válido, usar el formateador estándar
		}
	}
	return formatApiError(error);
}

/**
 * Descarga un archivo binario autenticado desde la API y dispara la descarga en el navegador.
 */
export async function descargarArchivoApi(
	url: string,
	nombreArchivo: string,
	params?: Record<string, string | number | boolean | undefined>,
): Promise<void> {
	const response = await api.get<Blob>(url, {
		params,
		responseType: "blob",
	});
	const blobUrl = URL.createObjectURL(response.data);
	const anchor = document.createElement("a");
	anchor.href = blobUrl;
	anchor.download = nombreArchivo;
	document.body.appendChild(anchor);
	anchor.click();
	anchor.remove();
	// Diferir la revocación evita cancelar la descarga en Safari / iOS
	setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

/** Envuelve descargas con estado de carga por clave y manejo uniforme de errores. */
export function useExportar() {
	const [exportando, setExportando] = useState<string | null>(null);

	const ejecutar = useCallback(
		async (clave: string, tarea: () => Promise<void>) => {
			if (exportando) return;
			setExportando(clave);
			try {
				await tarea();
			} catch (error) {
				toast.error(await extraerErrorBlob(error));
			} finally {
				setExportando(null);
			}
		},
		[exportando],
	);

	return {
		exportando,
		estaExportando: (clave: string) => exportando === clave,
		ejecutar,
	};
}
