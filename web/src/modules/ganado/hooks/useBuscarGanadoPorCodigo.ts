import { useMutation } from "@tanstack/react-query";
import { ganadoService } from "../services/ganadoService";

/** Busca por arete exacto (lectura de QR, código de barras o RFID). */
export function useBuscarGanadoPorCodigo() {
	return useMutation({
		mutationFn: (codigo: string) =>
			ganadoService.buscarPorIdentificador(codigo),
	});
}
