import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2, UserPlus } from "lucide-react";
import { z } from "zod";
import { AuthCard } from "@/components/auth/AuthCard";
import { CampoTexto } from "@/components/CampoTexto";
import { Button, buttonVariants } from "@/components/ui/button";
import {
	getVisibleFieldErrors,
	handleFormSubmitWithFocus,
} from "@/lib/formAccessibility";
import { formatApiError } from "@/lib/utils";
import { useLogout } from "@/modules/auth/hooks/useLogout";
import { registerSchema } from "@/modules/auth/schemas";
import { useAuthStore } from "@/modules/auth/store/authStore";
import {
	useAceptarInvitacion,
	useConsultarInvitacion,
	useRegistrarConInvitacion,
} from "@/modules/organizacion/hooks/useInvitacion";
import {
	ETIQUETA_ROL,
	type InvitacionPublicaDto,
} from "@/modules/organizacion/types";

export const Route = createFileRoute("/invitacion")({
	validateSearch: z.object({ token: z.string().catch("") }),
	component: Invitacion,
});

function Invitacion() {
	const { token } = Route.useSearch();
	const { data: invitacion, isError, error } = useConsultarInvitacion(token);

	return (
		<AuthCard
			icon={UserPlus}
			titulo={
				invitacion ? `Únete a ${invitacion.rancho}` : "Invitación a un rancho"
			}
			descripcion={
				invitacion
					? `Te invitaron como ${ETIQUETA_ROL[invitacion.rol].toLowerCase()} con el correo ${invitacion.email}.`
					: "Comprobamos el enlace que recibiste por correo."
			}
		>
			{invitacion ? (
				<Respuesta token={token} invitacion={invitacion} />
			) : (
				<p role="status" className="text-center text-sm">
					{!token && (
						<span className="text-destructive">El enlace está incompleto.</span>
					)}
					{token && !isError && (
						<span className="flex items-center justify-center gap-2 text-muted-foreground">
							<Loader2 className="size-4 animate-spin" /> Comprobando…
						</span>
					)}
					{isError && (
						<span className="text-destructive">
							{formatApiError(error)}. Pide que te inviten de nuevo.
						</span>
					)}
				</p>
			)}
		</AuthCard>
	);
}

interface RespuestaProps {
	token: string;
	invitacion: InvitacionPublicaDto;
}

/** Cada caso tiene una sola acción: registrarse, iniciar sesión, aceptar o cambiar de cuenta. */
function Respuesta({ token, invitacion }: RespuestaProps) {
	const user = useAuthStore((s) => (s.accessToken ? s.user : null));
	const { mutate: aceptar, isPending } = useAceptarInvitacion();
	const { mutate: cerrarSesion, isPending: cerrando } = useLogout();

	if (!user) {
		return invitacion.tieneCuenta ? (
			<Link
				to="/login"
				search={{ invitacion: token }}
				className={buttonVariants({ className: "w-full" })}
			>
				Iniciar sesión para unirme
			</Link>
		) : (
			<Registro token={token} invitacion={invitacion} />
		);
	}

	if (user.email.toLowerCase() !== invitacion.email.toLowerCase()) {
		return (
			<>
				<p className="text-center text-sm">
					Tu sesión es de {user.email}. Ciérrala y vuelve a abrir el enlace del
					correo.
				</p>
				<Button
					className="w-full"
					disabled={cerrando}
					onClick={() => cerrarSesion()}
				>
					Cerrar sesión
				</Button>
			</>
		);
	}

	return (
		<Button
			className="w-full"
			disabled={isPending}
			onClick={() => aceptar(token)}
		>
			{isPending && <Loader2 className="size-4 animate-spin" />}
			Unirme al rancho
		</Button>
	);
}

function Registro({ token, invitacion }: RespuestaProps) {
	const { mutate, isPending } = useRegistrarConInvitacion();
	const form = useForm({
		defaultValues: { name: "", password: "" },
		validators: { onChange: registerSchema },
		onSubmit: ({ value }) =>
			mutate({
				token,
				email: invitacion.email,
				name: value.name.trim(),
				password: value.password,
			}),
	});

	return (
		<form
			noValidate
			onSubmit={(e) => handleFormSubmitWithFocus(e, form.handleSubmit)}
			className="space-y-4 text-left"
		>
			{/* Fijo: la invitación es para este correo. Visible para el gestor de contraseñas. */}
			<CampoTexto
				id="email"
				label="Correo electrónico"
				type="email"
				autoComplete="username"
				value={invitacion.email}
				readOnly
			/>
			<form.Field name="name">
				{(field) => (
					<CampoTexto
						id={field.name}
						label="Nombre completo"
						autoComplete="name"
						value={field.state.value}
						onBlur={field.handleBlur}
						onChange={(e) => field.handleChange(e.target.value)}
						errors={getVisibleFieldErrors(field.state.meta)}
						disabled={isPending}
					/>
				)}
			</form.Field>
			<form.Field name="password">
				{(field) => (
					<CampoTexto
						id={field.name}
						label="Contraseña"
						type="password"
						autoComplete="new-password"
						value={field.state.value}
						onBlur={field.handleBlur}
						onChange={(e) => field.handleChange(e.target.value)}
						errors={getVisibleFieldErrors(field.state.meta)}
						disabled={isPending}
					/>
				)}
			</form.Field>
			<p className="text-xs text-muted-foreground">
				Mín. 12 caracteres, con mayúscula, minúscula, número y carácter
				especial.
			</p>
			<Button type="submit" className="w-full" disabled={isPending}>
				{isPending && <Loader2 className="size-4 animate-spin" />}
				Crear cuenta y unirme
			</Button>
		</form>
	);
}
