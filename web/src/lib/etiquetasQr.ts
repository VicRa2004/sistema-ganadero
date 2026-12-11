const RUTA_FICHA = "/dashboard/ganado/";

/** URL absoluta de la ficha: cualquier app de cámara abre la ficha al leer el QR. */
export function urlFichaGanado(id: number): string {
	return `${window.location.origin}${RUTA_FICHA}${id}`;
}

/** Id del animal si el texto leído es una URL de ficha (de cualquier dominio). */
export function idDeCodigoQr(texto: string): number | null {
	const m = texto.match(/\/dashboard\/ganado\/(\d+)\/?$/);
	return m ? Number(m[1]) : null;
}

const escapar = (s: string) =>
	s.replace(
		/[&<>"]/g,
		(c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c,
	);

/** Abre una ventana con las etiquetas QR (una por animal) y lanza la impresión. */
export async function imprimirEtiquetas(
	ganados: { id: number; identificador: string }[],
): Promise<void> {
	// Se abre antes de cualquier await para que el navegador no la bloquee como popup
	const ventana = window.open("", "_blank");
	if (!ventana)
		throw new Error("Permite las ventanas emergentes para imprimir.");
	try {
		const { default: QRCode } = await import("qrcode");
		const etiquetas = await Promise.all(
			ganados.map(async (g) => {
				const qr = await QRCode.toDataURL(urlFichaGanado(g.id), {
					margin: 1,
					width: 240,
				});
				return `<figure><img src="${qr}" alt=""><figcaption>${escapar(g.identificador)}</figcaption></figure>`;
			}),
		);
		ventana.document.write(`<!doctype html><html lang="es"><head><title>Etiquetas QR</title><style>
			body{font-family:system-ui,sans-serif;margin:0;display:flex;flex-wrap:wrap;gap:8mm;padding:8mm}
			figure{margin:0;width:45mm;text-align:center;break-inside:avoid;border:1px dashed #999;padding:3mm}
			img{width:100%}figcaption{font-weight:700;font-size:14pt;word-break:break-all}
		</style></head><body>${etiquetas.join("")}</body></html>`);
		ventana.document.close();
		ventana.focus();
		setTimeout(() => ventana.print(), 150);
	} catch (error) {
		ventana.close();
		throw error;
	}
}
