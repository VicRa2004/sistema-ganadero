import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Building2, Plus } from "lucide-react";
import { z } from "zod";
import { CampoTexto } from "@/components/CampoTexto";
import { ListaEstado } from "@/components/ListaEstado";
import { Paginacion } from "@/components/Paginacion";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	getVisibleFieldErrors,
	handleFormSubmitWithFocus,
} from "@/lib/formAccessibility";
import {
	useCrearRancho,
	useListarRanchos,
} from "@/modules/organizacion/hooks/useRanchos";

export const Route = createFileRoute("/dashboard/ranchos")({
	beforeLoad: ({ context }) => {
		if (context.auth.user?.role !== "ADMIN") {
			throw redirect({ to: "/dashboard" });
		}
	},
	component: RanchosComponent,
});

const PAGE_SIZE = 10;

const ranchoSchema = z.object({
	nombre: z.string().trim().min(2, "Debe tener al menos 2 caracteres").max(150),
	duenoNombre: z
		.string()
		.trim()
		.min(2, "Debe tener al menos 2 caracteres")
		.max(255),
	duenoEmail: z.email("Introduce un correo electrónico válido."),
});

const CAMPOS = [
	["nombre", "Nombre del rancho", "text"],
	["duenoNombre", "Nombre del dueño", "text"],
	["duenoEmail", "Correo del dueño", "email"],
] as const;

function RanchoForm({ onClose }: { onClose: () => void }) {
	const { mutate: crear, isPending } = useCrearRancho();
	const form = useForm({
		defaultValues: { nombre: "", duenoNombre: "", duenoEmail: "" },
		validators: { onChange: ranchoSchema },
		onSubmit: ({ value }) =>
			crear(
				{
					nombre: value.nombre.trim(),
					dueno: {
						nombre: value.duenoNombre.trim(),
						email: value.duenoEmail.trim(),
					},
				},
				{ onSuccess: onClose },
			),
	});

	return (
		<form
			noValidate
			onSubmit={(e) => handleFormSubmitWithFocus(e, form.handleSubmit)}
			className="space-y-4 py-2"
		>
			{CAMPOS.map(([nombre, label, type]) => (
				<form.Field key={nombre} name={nombre}>
					{(field) => (
						<CampoTexto
							id={field.name}
							label={label}
							type={type}
							autoComplete="off"
							value={field.state.value}
							onBlur={field.handleBlur}
							onChange={(e) => field.handleChange(e.target.value)}
							errors={getVisibleFieldErrors(field.state.meta)}
							disabled={isPending}
						/>
					)}
				</form.Field>
			))}
			<div className="flex justify-end gap-2">
				<Button type="button" variant="outline" onClick={onClose}>
					Cancelar
				</Button>
				<Button type="submit" disabled={isPending}>
					{isPending ? "Creando..." : "Crear rancho"}
				</Button>
			</div>
		</form>
	);
}

function RanchosComponent() {
	const [page, setPage] = useState(1);
	const [creando, setCreando] = useState(false);
	const { data, isLoading, isError, refetch } = useListarRanchos(
		page,
		PAGE_SIZE,
	);

	return (
		<div className="space-y-8 py-6 animate-fade-in">
			<section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
				<div className="flex items-center gap-3">
					<div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
						<Building2 className="size-5" />
					</div>
					<div className="text-left">
						<h1 className="text-2xl font-extrabold tracking-tight">Ranchos</h1>
						<p className="text-sm text-muted-foreground">
							Ranchos dados de alta en la plataforma
						</p>
					</div>
				</div>
				<Button onClick={() => setCreando(true)} className="gap-2">
					<Plus className="size-4" />
					Crear rancho
				</Button>
			</section>

			<ListaEstado isLoading={isLoading} isError={isError} onRetry={refetch} />

			{data && (
				<>
					<div className="overflow-x-auto rounded-xl border border-border">
						<Table className="min-w-[550px]">
							<TableHeader>
								<TableRow>
									<TableHead>Rancho</TableHead>
									<TableHead>Dueños</TableHead>
									<TableHead>Miembros</TableHead>
									<TableHead>Alta</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{data.data.length === 0 && (
									<TableRow>
										<TableCell
											colSpan={4}
											className="py-10 text-center text-muted-foreground"
										>
											Aún no hay ranchos.
										</TableCell>
									</TableRow>
								)}
								{data.data.map((r) => (
									<TableRow key={r.id}>
										<TableCell className="font-medium">{r.nombre}</TableCell>
										<TableCell>
											{r.duenos.map((d) => d.email).join(", ")}
										</TableCell>
										<TableCell>{r.totalMiembros}</TableCell>
										<TableCell>
											{new Date(r.createdAt).toLocaleDateString()}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
					<Paginacion
						page={page}
						totalPages={data.totalPages}
						onChange={setPage}
					/>
				</>
			)}

			<Dialog open={creando} onOpenChange={setCreando}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>Crear rancho</DialogTitle>
						<DialogDescription>
							Si el dueño aún no tiene cuenta, se crea y recibe un correo para
							elegir su contraseña.
						</DialogDescription>
					</DialogHeader>
					{creando && <RanchoForm onClose={() => setCreando(false)} />}
				</DialogContent>
			</Dialog>
		</div>
	);
}
