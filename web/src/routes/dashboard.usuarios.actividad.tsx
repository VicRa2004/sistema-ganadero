import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, ArrowLeft } from "lucide-react";
import { CampoSelect } from "@/components/CampoSelect";
import { ListaEstado } from "@/components/ListaEstado";
import { Badge } from "@/components/ui/badge";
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
import { useUsoUsuarios } from "@/modules/auditoria/hooks/useUsoUsuarios";

export const Route = createFileRoute("/dashboard/usuarios/actividad")({
	beforeLoad: async ({ context }) => {
		await requireAuthAndPermission(context, "auditoria", "read");
	},
	component: ActividadComponent,
});

const PERIODOS = [7, 30, 90] as const;

const relativo = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
const UNIDADES: Array<[Intl.RelativeTimeFormatUnit, number]> = [
	["day", 86_400_000],
	["hour", 3_600_000],
	["minute", 60_000],
];

function haceCuanto(iso: string | null): string {
	if (!iso) return "Nunca";
	const diferencia = new Date(iso).getTime() - Date.now();
	for (const [unidad, ms] of UNIDADES) {
		if (Math.abs(diferencia) >= ms) {
			return relativo.format(Math.round(diferencia / ms), unidad);
		}
	}
	return "Ahora mismo";
}

const nombreModulo = (modulo: string) =>
	(modulo.charAt(0).toUpperCase() + modulo.slice(1)).replaceAll("-", " ");

function ActividadComponent() {
	const [dias, setDias] = useState<number>(30);
	const { data = [], isLoading, isError } = useUsoUsuarios(dias);

	const totalAcciones = data.reduce((suma, u) => suma + u.acciones, 0);
	const usuariosActivos = data.filter((u) => u.acciones > 0).length;
	const totalesPorModulo = new Map<string, number>();
	for (const u of data) {
		for (const m of u.modulos) {
			totalesPorModulo.set(
				m.modulo,
				(totalesPorModulo.get(m.modulo) ?? 0) + m.total,
			);
		}
	}
	const moduloTop = [...totalesPorModulo].sort((a, b) => b[1] - a[1])[0];
	const maxAcciones = Math.max(1, ...data.map((u) => u.acciones));

	const resumen = [
		{
			etiqueta: "Usuarios con actividad",
			valor: `${usuariosActivos} de ${data.length}`,
		},
		{
			etiqueta: "Acciones registradas",
			valor: totalAcciones.toLocaleString("es"),
		},
		{
			etiqueta: "Módulo más usado",
			valor: moduloTop ? nombreModulo(moduloTop[0]) : "—",
		},
	];

	return (
		<div className="space-y-8 py-6 animate-fade-in">
			<section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
				<div className="flex items-center gap-3">
					<div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
						<Activity className="size-5" />
					</div>
					<div className="text-left">
						<h1 className="text-2xl font-extrabold tracking-tight">
							Actividad de usuarios
						</h1>
						<p className="text-sm text-muted-foreground">
							Altas, cambios y bajas que hace cada cuenta. Las consultas no se
							cuentan.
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

			<div className="w-full sm:max-w-48 text-left">
				<CampoSelect
					id="periodo"
					label="Periodo"
					value={dias}
					onChange={(e) => setDias(Number(e.target.value))}
				>
					{PERIODOS.map((d) => (
						<option key={d} value={d}>
							Últimos {d} días
						</option>
					))}
				</CampoSelect>
			</div>

			<ListaEstado isLoading={isLoading} isError={isError} />

			{!isLoading && !isError && (
				<>
					<dl className="grid gap-4 sm:grid-cols-3">
						{resumen.map((r) => (
							<div
								key={r.etiqueta}
								className="rounded-xl border border-border bg-card p-4 text-left"
							>
								<dt className="text-xs text-muted-foreground">{r.etiqueta}</dt>
								<dd className="text-2xl font-bold tabular-nums mt-1">
									{r.valor}
								</dd>
							</div>
						))}
					</dl>

					<div className="overflow-x-auto rounded-xl border border-border">
						<Table className="min-w-[760px]">
							<TableHeader>
								<TableRow>
									<TableHead>Usuario</TableHead>
									<TableHead className="w-48">Acciones</TableHead>
									<TableHead>Módulos más usados</TableHead>
									<TableHead>Último cambio</TableHead>
									<TableHead>Último acceso</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{data.length === 0 && (
									<TableRow>
										<TableCell
											colSpan={5}
											className="py-10 text-center text-muted-foreground"
										>
											No hay usuarios.
										</TableCell>
									</TableRow>
								)}
								{data.map((u) => (
									<TableRow key={u.usuario.id}>
										<TableCell>
											<span className="font-medium">{u.usuario.nombre}</span>
											{!u.usuario.activo && (
												<Badge variant="outline" className="ml-2">
													Inactivo
												</Badge>
											)}
											<span className="block text-xs text-muted-foreground">
												{u.usuario.email}
											</span>
										</TableCell>
										<TableCell>
											<div className="flex items-center gap-2">
												<span className="w-10 text-right tabular-nums font-semibold">
													{u.acciones}
												</span>
												<div
													className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden"
													aria-hidden="true"
												>
													<div
														className="h-full rounded-full bg-primary"
														style={{
															width: `${(u.acciones / maxAcciones) * 100}%`,
														}}
													/>
												</div>
											</div>
										</TableCell>
										<TableCell>
											{u.modulos.length === 0 ? (
												<span className="text-muted-foreground">—</span>
											) : (
												<div className="flex flex-wrap gap-1.5">
													{u.modulos.slice(0, 3).map((m) => (
														<Badge key={m.modulo} variant="secondary">
															{nombreModulo(m.modulo)} · {m.total}
														</Badge>
													))}
												</div>
											)}
										</TableCell>
										<TableCell
											className="whitespace-nowrap"
											title={
												u.ultimaActividad
													? new Date(u.ultimaActividad).toLocaleString()
													: undefined
											}
										>
											{haceCuanto(u.ultimaActividad)}
										</TableCell>
										<TableCell
											className="whitespace-nowrap"
											title={
												u.ultimoAcceso
													? new Date(u.ultimoAcceso).toLocaleString()
													: undefined
											}
										>
											{haceCuanto(u.ultimoAcceso)}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
				</>
			)}
		</div>
	);
}
