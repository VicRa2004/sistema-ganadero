import { api } from "@/config/axios";
import { descargarArchivoApi } from "@/lib/descargarArchivo";
import type {
	ActualizarGanadoInput,
	ConfirmacionImportacionGanadoDto,
	DarDeBajaGanadoInput,
	FotoGanadoDto,
	GanadoDetalleDto,
	GanadoDto,
	GanadoFilters,
	GenealogiaDto,
	HistorialPesajesDto,
	MotivoBajaDto,
	PaginatedResponse,
	PrevisualizacionImportacionGanadoDto,
	RegistrarGanadoInput,
	RegistrarPesajeInput,
	TrasladoDto,
	TrasladarGanadoInput,
} from "../types";

/** Construye un FormData a partir del input de ganado (para soportar imagen) */
function buildGanadoFormData(
	input: RegistrarGanadoInput | ActualizarGanadoInput,
): FormData {
	const formData = new FormData();
	const entries = Object.entries(input) as [string, unknown][];
	for (const [key, value] of entries) {
		if (value === undefined) continue;
		if (value === null) {
			formData.append(key, "");
		} else if (value instanceof File) {
			formData.append(key, value);
		} else {
			formData.append(key, String(value));
		}
	}
	return formData;
}

export const ganadoService = {
	async listar(filters: GanadoFilters): Promise<PaginatedResponse<GanadoDto>> {
		const { data } = await api.get<PaginatedResponse<GanadoDto>>("/ganado", {
			params: {
				page: filters.page,
				limit: filters.limit,
				identificador: filters.identificador || undefined,
				sexo: filters.sexo || undefined,
				razaId: filters.razaId || undefined,
				terrenoId: filters.terrenoId || undefined,
				propietarioId: filters.propietarioId || undefined,
				soloActivos: filters.soloActivos !== false ? "true" : "false",
			},
		});
		return data;
	},

	async obtenerDetalle(
		idOrIdentificador: string | number,
	): Promise<GanadoDetalleDto> {
		const { data } = await api.get<GanadoDetalleDto>(
			`/ganado/${idOrIdentificador}`,
		);
		return data;
	},

	async registrar(input: RegistrarGanadoInput): Promise<GanadoDto> {
		const formData = buildGanadoFormData(input);
		const { data } = await api.post<GanadoDto>("/ganado", formData, {
			headers: { "Content-Type": "multipart/form-data" },
		});
		return data;
	},

	async actualizar(
		id: number,
		input: ActualizarGanadoInput,
	): Promise<GanadoDto> {
		const formData = buildGanadoFormData(input);
		const { data } = await api.put<GanadoDto>(`/ganado/${id}`, formData, {
			headers: { "Content-Type": "multipart/form-data" },
		});
		return data;
	},

	async registrarPesaje(
		id: number,
		input: RegistrarPesajeInput,
	): Promise<GanadoDto> {
		const { data } = await api.post<GanadoDto>(`/ganado/${id}/pesajes`, input);
		return data;
	},

	/** Ganado con ese arete exacto (sin distinguir mayúsculas), incluidos los dados de baja. */
	async buscarPorIdentificador(codigo: string): Promise<GanadoDto> {
		const { data } = await ganadoService.listar({
			page: 1,
			limit: 50,
			identificador: codigo,
			soloActivos: false,
		});
		const ganado = data.find(
			(g) => g.identificador.toLowerCase() === codigo.toLowerCase(),
		);
		if (!ganado) throw new Error(`No hay ganado con el arete «${codigo}».`);
		return ganado;
	},

	async listarTraslados(id: number): Promise<TrasladoDto[]> {
		const { data } = await api.get<TrasladoDto[]>(`/ganado/${id}/traslados`);
		return data;
	},

	async listarFotos(id: number): Promise<FotoGanadoDto[]> {
		const { data } = await api.get<FotoGanadoDto[]>(`/ganado/${id}/fotos`);
		return data;
	},

	async agregarFoto(id: number, archivo: File): Promise<FotoGanadoDto> {
		const formData = new FormData();
		formData.append("foto", archivo);
		const { data } = await api.post<FotoGanadoDto>(
			`/ganado/${id}/fotos`,
			formData,
			{ headers: { "Content-Type": "multipart/form-data" } },
		);
		return data;
	},

	async eliminarFoto(id: number, fotoId: number): Promise<void> {
		await api.delete(`/ganado/${id}/fotos/${fotoId}`);
	},

	async listarPesajes(id: number): Promise<HistorialPesajesDto> {
		const { data } = await api.get<HistorialPesajesDto>(
			`/ganado/${id}/pesajes`,
		);
		return data;
	},

	async obtenerGenealogia(
		id: number,
		generaciones = 3,
	): Promise<GenealogiaDto> {
		const { data } = await api.get<GenealogiaDto>(`/ganado/${id}/genealogia`, {
			params: { generaciones },
		});
		return data;
	},

	async trasladar(id: number, input: TrasladarGanadoInput): Promise<GanadoDto> {
		const { data } = await api.post<GanadoDto>(
			`/ganado/${id}/traslados`,
			input,
		);
		return data;
	},

	async darDeBaja(id: number, input: DarDeBajaGanadoInput): Promise<GanadoDto> {
		const { data } = await api.post<GanadoDto>(`/ganado/${id}/baja`, input);
		return data;
	},

	async listarMotivosBaja(): Promise<MotivoBajaDto[]> {
		const { data } = await api.get<MotivoBajaDto[]>("/ganado/motivos-baja");
		return data;
	},

	async eliminar(id: number): Promise<void> {
		await api.delete(`/ganado/${id}`);
	},

	async descargarPlantillaCsv(): Promise<void> {
		await descargarArchivoApi(
			"/ganado/importar/plantilla",
			"plantilla-ganado.csv",
		);
	},

	async previsualizarImportacion(
		csv: string,
	): Promise<PrevisualizacionImportacionGanadoDto> {
		const { data } = await api.post<PrevisualizacionImportacionGanadoDto>(
			"/ganado/importar/previsualizar",
			{ csv },
		);
		return data;
	},

	async confirmarImportacion(
		csv: string,
	): Promise<ConfirmacionImportacionGanadoDto> {
		const { data } = await api.post<ConfirmacionImportacionGanadoDto>(
			"/ganado/importar/confirmar",
			{ csv },
		);
		return data;
	},

	async exportarCsv(
		filters: Omit<GanadoFilters, "page" | "limit">,
	): Promise<void> {
		await descargarArchivoApi("/ganado/exportar/csv", "ganado.csv", {
			identificador: filters.identificador || undefined,
			sexo: filters.sexo || undefined,
			razaId: filters.razaId || undefined,
			terrenoId: filters.terrenoId || undefined,
			propietarioId: filters.propietarioId || undefined,
			soloActivos: filters.soloActivos !== false ? "true" : "false",
		});
	},

	async exportarFichaPdf(idOrIdentificador: string | number): Promise<void> {
		await descargarArchivoApi(
			`/ganado/${idOrIdentificador}/ficha-pdf`,
			`ficha-ganado-${idOrIdentificador}.pdf`,
		);
	},
};
