import { api } from "@/config/axios";
import type {
	ActivacionDosFactores,
	AuthResponse,
	ConfiguracionDosFactores,
	EstadoDosFactores,
	LoginResponse,
	PermissionDto,
	SesionDto,
	UserDto,
} from "../types";

export const authService = {
	async login(credentials: Record<string, string>): Promise<LoginResponse> {
		const { data } = await api.post<LoginResponse>("/auth/login", credentials);
		return data;
	},

	async verificarDosFactores(input: {
		tokenDesafio: string;
		codigo: string;
	}): Promise<AuthResponse> {
		const { data } = await api.post<AuthResponse>(
			"/auth/2fa/login/verificar",
			input,
		);
		return data;
	},

	/** Con tokenDesafio: durante el login (ADMIN obligado). Sin él: desde el perfil, con sesión. */
	async configurarDosFactores(
		tokenDesafio?: string,
	): Promise<ConfiguracionDosFactores> {
		const { data } = await api.post<ConfiguracionDosFactores>(
			tokenDesafio ? "/auth/2fa/login/configurar" : "/auth/2fa/configurar",
			{ tokenDesafio },
		);
		return data;
	},

	async activarDosFactores(input: {
		tokenDesafio?: string;
		codigo: string;
	}): Promise<ActivacionDosFactores> {
		const { data } = await api.post<ActivacionDosFactores>(
			input.tokenDesafio ? "/auth/2fa/login/activar" : "/auth/2fa/activar",
			input,
		);
		return data;
	},

	async estadoDosFactores(): Promise<EstadoDosFactores> {
		const { data } = await api.get<EstadoDosFactores>("/auth/2fa");
		return data;
	},

	async listarSesiones(): Promise<SesionDto[]> {
		const { data } = await api.get<SesionDto[]>("/auth/sesiones");
		return data;
	},

	async revocarSesion(id: number): Promise<void> {
		await api.delete(`/auth/sesiones/${id}`);
	},

	/** Responde lo mismo exista o no el correo; la cuenta se activa al verificarlo. */
	async register(
		userData: Record<string, string>,
	): Promise<{ message: string }> {
		const { data } = await api.post<{ message: string }>(
			"/auth/register",
			userData,
		);
		return data;
	},

	async verificarEmail(token: string): Promise<void> {
		await api.post("/auth/verify-email", { token });
	},

	async solicitarRecuperacion(email: string): Promise<{ message: string }> {
		const { data } = await api.post<{ message: string }>(
			"/auth/forgot-password",
			{
				email,
			},
		);
		return data;
	},

	async restablecerPassword(input: {
		token: string;
		password: string;
	}): Promise<void> {
		await api.post("/auth/reset-password", input);
	},

	async logout(): Promise<void> {
		await api.post("/auth/logout");
	},

	async changePassword(input: {
		currentPassword: string;
		newPassword: string;
	}): Promise<void> {
		await api.post("/auth/change-password", input);
	},

	async updateProfile(input: {
		name: string;
		email: string;
	}): Promise<UserDto> {
		const { data } = await api.patch<UserDto>("/auth/me", input);
		return data;
	},

	async getPermissions(userId: number): Promise<PermissionDto[]> {
		const { data } = await api.get<PermissionDto[]>(
			`/permissions/users/${userId}`,
		);
		return data;
	},
};
