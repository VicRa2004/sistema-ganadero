import { api } from "@/config/axios";
import type {
	CrearRanchoInput,
	InvitacionDto,
	InvitacionPublicaDto,
	MiembroDto,
	MiRanchoDto,
	RanchoDto,
	RolMiembro,
} from "../types";

export const organizacionService = {
	async misRanchos(): Promise<MiRanchoDto[]> {
		const { data } = await api.get<MiRanchoDto[]>("/organizaciones");
		return data;
	},

	async listarTodos(
		page: number,
		limit: number,
	): Promise<{
		data: RanchoDto[];
		page: number;
		totalItems: number;
		totalPages: number;
	}> {
		const { data } = await api.get("/organizaciones/todas", {
			params: { page, limit },
		});
		return data;
	},

	async crear(
		input: CrearRanchoInput,
	): Promise<{ id: number; nombre: string; cuentaCreada: boolean }> {
		const { data } = await api.post("/organizaciones", input);
		return data;
	},

	async listarMiembros(): Promise<MiembroDto[]> {
		const { data } = await api.get<MiembroDto[]>("/organizaciones/miembros");
		return data;
	},

	async cambiarRol(input: {
		usuarioId: number;
		rol: RolMiembro;
	}): Promise<void> {
		await api.patch(`/organizaciones/miembros/${input.usuarioId}`, {
			rol: input.rol,
		});
	},

	async expulsar(usuarioId: number): Promise<void> {
		await api.delete(`/organizaciones/miembros/${usuarioId}`);
	},

	async listarInvitaciones(): Promise<InvitacionDto[]> {
		const { data } = await api.get<InvitacionDto[]>(
			"/organizaciones/invitaciones",
		);
		return data;
	},

	async invitar(input: { email: string; rol: RolMiembro }): Promise<void> {
		await api.post("/organizaciones/invitaciones", input);
	},

	async revocarInvitacion(id: number): Promise<void> {
		await api.delete(`/organizaciones/invitaciones/${id}`);
	},

	async consultarInvitacion(token: string): Promise<InvitacionPublicaDto> {
		const { data } = await api.post<InvitacionPublicaDto>("/auth/invitacion", {
			token,
		});
		return data;
	},

	async aceptarInvitacion(token: string): Promise<{ id: number }> {
		const { data } = await api.post<{ id: number }>(
			"/organizaciones/invitaciones/aceptar",
			{ token },
		);
		return data;
	},
};
