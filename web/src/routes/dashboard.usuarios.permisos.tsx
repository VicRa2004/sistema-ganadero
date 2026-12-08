import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, KeyRound, Minus } from "lucide-react";
import { ListaEstado } from "@/components/ListaEstado";
import { buttonVariants } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { requireAuthAndPermission } from "@/modules/auth/guards/permissionGuard";
import { useListarPermisos } from "@/modules/permiso/hooks/useListarPermisos";
import { useListarRoles } from "@/modules/permiso/hooks/useListarRoles";

export const Route = createFileRoute("/dashboard/usuarios/permisos")({
	beforeLoad: async ({ context }) => {
		await requireAuthAndPermission(context, "permissions", "read");
	},
	component: PermisosComponent,
});

const ACCIONES = [
	{ clave: "read", etiqueta: "Ver" },
	{ clave: "create", etiqueta: "Crear" },
	{ clave: "update", etiqueta: "Editar" },
	{ clave: "delete", etiqueta: "Eliminar" },
] as const;

const RECURSOS: Record<string, string> = {
	users: "Usuarios",
	permissions: "Permisos",
	ganado: "Ganado",
	terreno: "Terrenos",
	"inventario-insumos": "Inventario de insumos",
	propietario: "Propietarios",
	razas: "Razas",
	"sesiones-sanitarias": "Sesiones sanitarias",
	"tratamientos-medicos": "Tratamientos médicos",
	veterinarios: "Veterinarios",
	reproduccion: "Reproducción",
	comercial: "Comercial y costos",
	lotes: "Lotes",
	alimentacion: "Alimentación",
	auditoria: "Auditoría",
};

function PermisosComponent() {
	const permisos = useListarPermisos();
	const roles = useListarRoles();

	const listaPermisos = permisos.data ?? [];
	const listaRoles = roles.data ?? [];
	const recursos = [...new Set(listaPermisos.map((p) => p.resource))];
	// recurso:acción → id del permiso, para cruzarlo con los permissionIds de cada rol
	const idPorClave = new Map(
		listaPermisos.map((p) => [`${p.resource}:${p.action}`, p.id]),
	);
	const permisosPorRol = new Map(
		listaRoles.map((r) => [r.id, new Set(r.permissionIds)]),
	);

	return (
		<div className="space-y-8 py-6 animate-fade-in">
			<section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
				<div className="flex items-center gap-3">
					<div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
						<KeyRound className="size-5" />
					</div>
					<div className="text-left">
						<h1 className="text-2xl font-extrabold tracking-tight">Permisos</h1>
						<p className="text-sm text-muted-foreground">
							Qué puede hacer cada rol en cada módulo. Los permisos de una
							persona se ajustan desde Usuarios.
						</p>
					</div>
				</div>
				<Link
					to="/dashboard/usuarios"
					className={buttonVariants({ variant: "outline", className: "gap-2" })}
				>
					<ArrowLeft className="size-4" />
					Volver a usuarios
				</Link>
			</section>

			<ListaEstado
				isLoading={permisos.isLoading || roles.isLoading}
				isError={permisos.isError || roles.isError}
			/>

			{permisos.data && roles.data && (
				<div className="overflow-x-auto rounded-xl border border-border">
					<Table className="min-w-[640px]">
						<TableHeader>
							<TableRow>
								<TableHead rowSpan={2} className="align-bottom">
									Módulo
								</TableHead>
								{listaRoles.map((rol) => (
									<TableHead
										key={rol.id}
										colSpan={ACCIONES.length}
										className="text-center border-l border-border"
										title={rol.description ?? undefined}
									>
										{rol.name}
									</TableHead>
								))}
							</TableRow>
							<TableRow>
								{listaRoles.flatMap((rol) =>
									ACCIONES.map((a, i) => (
										<TableHead
											key={`${rol.id}-${a.clave}`}
											className={`text-center text-xs ${i === 0 ? "border-l border-border" : ""}`}
										>
											{a.etiqueta}
										</TableHead>
									)),
								)}
							</TableRow>
						</TableHeader>
						<TableBody>
							{recursos.map((recurso) => (
								<TableRow key={recurso}>
									<TableCell className="font-medium">
										{RECURSOS[recurso] ?? recurso}
									</TableCell>
									{listaRoles.flatMap((rol) =>
										ACCIONES.map((a, i) => {
											const id = idPorClave.get(`${recurso}:${a.clave}`);
											const tiene =
												id !== undefined &&
												!!permisosPorRol.get(rol.id)?.has(id);
											return (
												<TableCell
													key={`${rol.id}-${a.clave}`}
													className={`text-center ${i === 0 ? "border-l border-border" : ""}`}
												>
													{tiene ? (
														<Check
															className="size-4 mx-auto text-primary"
															aria-label={`${rol.name} puede ${a.etiqueta.toLowerCase()}`}
														/>
													) : (
														<Minus
															className="size-4 mx-auto text-muted-foreground/40"
															aria-label={`${rol.name} no puede ${a.etiqueta.toLowerCase()}`}
														/>
													)}
												</TableCell>
											);
										}),
									)}
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			)}
		</div>
	);
}
