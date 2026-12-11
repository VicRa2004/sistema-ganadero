import { AlertCircle, RefreshCw } from "lucide-react";
import { Skeleton } from "@/components/Skeleton";
import { Button } from "@/components/ui/button";

interface ListaEstadoProps {
	isLoading: boolean;
	isError: boolean;
	onRetry?: () => void;
}

/** Estados de carga (skeleton) y error comunes a todas las listas; el vacío lo resuelve cada tabla */
export function ListaEstado({ isLoading, isError, onRetry }: ListaEstadoProps) {
	if (isLoading) {
		return (
			<output className="block space-y-3" aria-busy="true">
				{[0, 1, 2, 3, 4].map((i) => (
					<Skeleton key={i} className="h-12 w-full" />
				))}
			</output>
		);
	}

	if (isError) {
		return (
			<div
				role="alert"
				className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-xl"
			>
				<span className="flex items-center gap-2">
					<AlertCircle className="size-4 shrink-0" />
					No se pudieron cargar los datos. Verifica tu conexión e intenta de
					nuevo.
				</span>
				{onRetry && (
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={onRetry}
						className="gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10"
					>
						<RefreshCw className="size-3.5" />
						Reintentar
					</Button>
				)}
			</div>
		);
	}

	return null;
}
