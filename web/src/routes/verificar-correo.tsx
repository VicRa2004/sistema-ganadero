import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2, MailCheck } from "lucide-react";
import { z } from "zod";
import { AuthCard } from "@/components/auth/AuthCard";
import { buttonVariants } from "@/components/ui/button";
import { formatApiError } from "@/lib/utils";
import { useVerificarEmail } from "@/modules/auth/hooks/useEnlacesCorreo";

export const Route = createFileRoute("/verificar-correo")({
	validateSearch: z.object({ token: z.string().catch("") }),
	component: VerificarCorreo,
});

function VerificarCorreo() {
	const { token } = Route.useSearch();
	const { mutate, isSuccess, isError, error } = useVerificarEmail();

	// biome-ignore lint/correctness/useExhaustiveDependencies: se verifica una vez por token
	useEffect(() => {
		if (token) mutate(token);
	}, [token]);

	return (
		<AuthCard
			icon={MailCheck}
			titulo="Verificación de correo"
			descripcion="Confirmamos que el correo es tuyo para activar la cuenta."
		>
			<div role="status" className="text-center text-sm">
				{!token && (
					<p className="text-destructive">El enlace está incompleto.</p>
				)}
				{token && !isSuccess && !isError && (
					<p className="flex items-center justify-center gap-2 text-muted-foreground">
						<Loader2 className="size-4 animate-spin" /> Verificando…
					</p>
				)}
				{isSuccess && <p>Correo verificado. Ya puedes iniciar sesión.</p>}
				{isError && (
					<p className="text-destructive">
						{formatApiError(error)} Regístrate de nuevo con el mismo correo para
						recibir otro enlace.
					</p>
				)}
			</div>
			<Link to="/login" className={buttonVariants({ className: "w-full" })}>
				Ir a iniciar sesión
			</Link>
		</AuthCard>
	);
}
