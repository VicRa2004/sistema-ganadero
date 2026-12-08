import { createFileRoute, Link } from "@tanstack/react-router";
import { useForm } from "@tanstack/react-form";
import { KeyRound, Loader2 } from "lucide-react";
import { z } from "zod";
import { AuthCard } from "@/components/auth/AuthCard";
import { CampoTexto } from "@/components/CampoTexto";
import { Button } from "@/components/ui/button";
import {
	getVisibleFieldErrors,
	handleFormSubmitWithFocus,
} from "@/lib/formAccessibility";
import { useSolicitarRecuperacion } from "@/modules/auth/hooks/useEnlacesCorreo";

export const Route = createFileRoute("/recuperar-contrasena")({
	component: RecuperarContrasena,
});

function RecuperarContrasena() {
	const { mutate, isPending, data } = useSolicitarRecuperacion();
	const form = useForm({
		defaultValues: { email: "" },
		validators: {
			onChange: z.object({
				email: z.email("Introduce un correo electrónico válido."),
			}),
		},
		onSubmit: ({ value }) => mutate(value.email.trim()),
	});

	return (
		<AuthCard
			icon={KeyRound}
			titulo="Recuperar contraseña"
			descripcion="Te enviaremos un enlace para elegir una contraseña nueva."
		>
			{data ? (
				<p role="status" className="text-center text-sm">
					{data.message}
				</p>
			) : (
				<form
					noValidate
					onSubmit={(e) => handleFormSubmitWithFocus(e, form.handleSubmit)}
					className="space-y-4"
				>
					<form.Field name="email">
						{(field) => (
							<CampoTexto
								id={field.name}
								label="Correo electrónico"
								type="email"
								autoComplete="email"
								value={field.state.value}
								onBlur={field.handleBlur}
								onChange={(e) => field.handleChange(e.target.value)}
								errors={getVisibleFieldErrors(field.state.meta)}
								disabled={isPending}
							/>
						)}
					</form.Field>
					<Button type="submit" className="w-full" disabled={isPending}>
						{isPending && <Loader2 className="size-4 animate-spin" />}
						Enviar enlace
					</Button>
				</form>
			)}
			<p className="text-center text-sm">
				<Link to="/login" className="font-medium text-primary hover:underline">
					Volver a iniciar sesión
				</Link>
			</p>
		</AuthCard>
	);
}
