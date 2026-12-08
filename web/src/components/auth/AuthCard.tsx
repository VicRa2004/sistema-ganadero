import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";

/** Marco de las páginas públicas de cuenta (verificar correo, recuperar contraseña). */
export function AuthCard({
	icon: Icon,
	titulo,
	descripcion,
	children,
}: {
	icon: LucideIcon;
	titulo: string;
	descripcion: string;
	children: ReactNode;
}) {
	return (
		<div className="flex items-center justify-center min-h-[75vh] py-12 px-4 animate-fade-in">
			<Card className="w-full max-w-md border border-border bg-card/60 backdrop-blur-md shadow-2xl rounded-2xl">
				<CardHeader className="space-y-2 text-center pb-6">
					<div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
						<Icon className="h-6 w-6" />
					</div>
					<CardTitle className="text-2xl font-extrabold tracking-tight">
						{titulo}
					</CardTitle>
					<CardDescription>{descripcion}</CardDescription>
				</CardHeader>
				<CardContent className="space-y-5">{children}</CardContent>
			</Card>
		</div>
	);
}
