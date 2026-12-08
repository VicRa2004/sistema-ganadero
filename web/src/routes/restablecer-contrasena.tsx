import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useForm } from "@tanstack/react-form";
import { Loader2, LockKeyhole } from "lucide-react";
import { z } from "zod";
import { AuthCard } from "@/components/auth/AuthCard";
import { CampoTexto } from "@/components/CampoTexto";
import { Button } from "@/components/ui/button";
import {
	getVisibleFieldErrors,
	handleFormSubmitWithFocus,
} from "@/lib/formAccessibility";
import { useRestablecerPassword } from "@/modules/auth/hooks/useEnlacesCorreo";
import { passwordSchema } from "@/modules/auth/schemas";

export const Route = createFileRoute("/restablecer-contrasena")({
	validateSearch: z.object({ token: z.string().catch("") }),
	component: RestablecerContrasena,
});

const schema = z
	.object({ password: passwordSchema, confirmar: z.string() })
	.refine((v) => v.password === v.confirmar, {
		message: "Las contraseñas no coinciden.",
		path: ["confirmar"],
	});

function RestablecerContrasena() {
	const { token } = Route.useSearch();
	const navigate = useNavigate();
	const { mutate, isPending } = useRestablecerPassword();
	const form = useForm({
		defaultValues: { password: "", confirmar: "" },
		validators: { onChange: schema },
		onSubmit: ({ value }) =>
			mutate(
				{ token, password: value.password },
				{ onSuccess: () => navigate({ to: "/login" }) },
			),
	});

	return (
		<AuthCard
			icon={LockKeyhole}
			titulo="Nueva contraseña"
			descripcion="Al guardarla se cerrarán tus sesiones abiertas."
		>
			{!token ? (
				<p role="status" className="text-center text-sm text-destructive">
					El enlace está incompleto. Pide uno nuevo.
				</p>
			) : (
				<form
					noValidate
					onSubmit={(e) => handleFormSubmitWithFocus(e, form.handleSubmit)}
					className="space-y-4"
				>
					{(["password", "confirmar"] as const).map((nombre) => (
						<form.Field key={nombre} name={nombre}>
							{(field) => (
								<CampoTexto
									id={field.name}
									label={
										nombre === "password"
											? "Contraseña nueva"
											: "Repite la contraseña"
									}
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
					))}
					<p className="text-xs text-muted-foreground">
						Mín. 12 caracteres, con mayúscula, minúscula, número y carácter
						especial.
					</p>
					<Button type="submit" className="w-full" disabled={isPending}>
						{isPending && <Loader2 className="size-4 animate-spin" />}
						Guardar contraseña
					</Button>
				</form>
			)}
			<p className="text-center text-sm">
				<Link
					to="/recuperar-contrasena"
					className="font-medium text-primary hover:underline"
				>
					Pedir otro enlace
				</Link>
			</p>
		</AuthCard>
	);
}
