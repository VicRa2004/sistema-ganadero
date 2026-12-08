import { api } from "@/config/axios";
import type { AuthResponse, PermissionDto, UserDto } from "../types";

export const authService = {
	async login(credentials: Record<string, string>): Promise<AuthResponse> {
		const { data } = await api.post<AuthResponse>("/auth/login", credentials);
		return data;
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
