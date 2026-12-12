import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
	codigos: string[];
	onContinuar: () => void;
	textoContinuar: string;
	isPending?: boolean;
}

/** Los códigos solo se muestran una vez: se pide guardarlos antes de seguir. */
export function CodigosRecuperacion({
	codigos,
	onContinuar,
	textoContinuar,
	isPending,
}: Props) {
	const [copiados, setCopiados] = useState(false);

	return (
		<div className="space-y-4 text-left">
			<h2 className="font-semibold">Guarda tus códigos de recuperación</h2>
			<p className="text-sm text-muted-foreground">
				Si pierdes el móvil, cada código te deja entrar una vez. No se volverán
				a mostrar: guárdalos en un lugar seguro.
			</p>
			<ul className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/40 p-3 font-mono text-sm">
				{codigos.map((c) => (
					<li key={c}>{c}</li>
				))}
			</ul>
			<div className="flex flex-wrap gap-2">
				<Button
					type="button"
					variant="outline"
					className="cursor-pointer"
					onClick={() =>
						navigator.clipboard
							.writeText(codigos.join("\n"))
							.then(() => setCopiados(true))
					}
				>
					{copiados ? <Check /> : <Copy />}
					{copiados ? "Copiados" : "Copiar"}
				</Button>
				<Button
					type="button"
					className="cursor-pointer"
					onClick={onContinuar}
					disabled={isPending}
				>
					{textoContinuar}
				</Button>
			</div>
		</div>
	);
}
