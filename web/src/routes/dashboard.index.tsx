import { createFileRoute, Link } from "@tanstack/react-router";
import { useAuthStore } from "@/modules/auth/store/authStore";
import { usePermissions } from "@/modules/auth/hooks/usePermissions";
import { useDashboardResumen } from "@/modules/dashboard/hooks/useDashboardResumen";
import { DashboardKpiGrid } from "@/components/dashboard/DashboardKpiGrid";
import { DashboardCharts } from "@/components/dashboard/DashboardCharts";
import { ListaEstado } from "@/components/ListaEstado";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardHeader,
	CardTitle,
	CardDescription,
	CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
	Activity,
	ArrowUpRight,
	Calendar,
	ClipboardList,
	Database,
	Dna,
	DollarSign,
	Heart,
	Layers,
	Loader2,
	ScrollText,
	ShieldAlert,
	ShieldCheck,
	Sprout,
	Stethoscope,
	User,
	UserCheck,
	Users,
	Warehouse,
	Wheat,
} from "lucide-react";

export const Route = createFileRoute("/dashboard/")({
	component: DashboardIndexComponent,
});

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface OperationCard {
	resource: string;
	title: string;
	description: string;
	icon: React.ElementType;
	readAction: string;
	badge: string;
	href: string;
}

// ─── Datos de tarjetas operativas ────────────────────────────────────────────

const OPERATIONS_DATA: OperationCard[] = [
	{
		resource: "ganado",
		title: "Trazabilidad de Ganado",
		description: "Control de pesaje, historial clínico y genealogía.",
		icon: Sprout,
		readAction: "read",
		badge: "Operativo",
		href: "/dashboard/ganado",
	},
	{
		resource: "lotes",
		title: "Lotes y Hatos",
		description: "Agrupación para pesaje, traslado y vacunación masiva.",
		icon: Layers,
		readAction: "read",
		badge: "Operativo",
		href: "/dashboard/lotes",
	},
	{
		resource: "reproduccion",
		title: "Reproducción",
		description: "Montas, inseminaciones, gestación, partos e indicadores.",
		icon: Heart,
		readAction: "read",
		badge: "Operativo",
		href: "/dashboard/reproduccion",
	},
	{
		resource: "terreno",
		title: "Control de Terrenos",
		description: "Asignación de potreros, mapas y rotación de terrenos.",
		icon: Warehouse,
		readAction: "read",
		badge: "Infraestructura",
		href: "/dashboard/terrenos",
	},
	{
		resource: "propietario",
		title: "Propietarios",
		description: "Registro y gestión de dueños de ganado y fierros de marca.",
		icon: Users,
		readAction: "read",
		badge: "Operativo",
		href: "/dashboard/propietarios",
	},
	{
		resource: "inventario-insumos",
		title: "Inventario de Insumos",
		description: "Stock, kardex y caducidad de vacunas, medicinas y alimento.",
		icon: Database,
		readAction: "read",
		badge: "Insumos",
		href: "/dashboard/insumos",
	},
	{
		resource: "alimentacion",
		title: "Alimentación y Raciones",
		description: "Planes de alimentación, suministros y autonomía de alimento.",
		icon: Wheat,
		readAction: "read",
		badge: "Insumos",
		href: "/dashboard/alimentacion",
	},
	{
		resource: "comercial",
		title: "Comercial y Costos",
		description: "Compras, ventas, gastos operativos y rentabilidad del hato.",
		icon: DollarSign,
		readAction: "read",
		badge: "Finanzas",
		href: "/dashboard/comercial",
	},
	{
		resource: "sesiones-sanitarias",
		title: "Sesiones Sanitarias",
		description: "Control de campañas de vacunación y desparasitación.",
		icon: Activity,
		readAction: "read",
		badge: "Sanidad",
		href: "/dashboard/sesiones-sanitarias",
	},
	{
		resource: "sesiones-sanitarias",
		title: "Calendario Sanitario",
		description: "Agenda de vacunación, tratamientos y planes recurrentes.",
		icon: Calendar,
		readAction: "read",
		badge: "Sanidad",
		href: "/dashboard/calendario-sanitario",
	},
	{
		resource: "tratamientos-medicos",
		title: "Tratamientos Médicos",
		description: "Historial de tratamientos y prescripciones veterinarias.",
		icon: Stethoscope,
		readAction: "read",
		badge: "Sanidad",
		href: "/dashboard/tratamientos-medicos",
	},
	{
		resource: "veterinarios",
		title: "Veterinarios",
		description: "Directorio de personal veterinario y especialistas.",
		icon: UserCheck,
		readAction: "read",
		badge: "Sanidad",
		href: "/dashboard/veterinarios",
	},
];

// ─── Componente principal ─────────────────────────────────────────────────────

function DashboardIndexComponent() {
	const user = useAuthStore((state) => state.user);
	const { can } = usePermissions();
	const {
		data: resumen,
		isLoading: isLoadingResumen,
		isError: isErrorResumen,
		refetch: refetchResumen,
	} = useDashboardResumen();

	const hasPermission = (resource: string, action: string): boolean => {
		return can(resource, action);
	};

	const canUsers = hasPermission("users", "read");
	const canRazas = hasPermission("razas", "read");
	const canAuditoria = hasPermission("auditoria", "read");
	const showAdminSection = canUsers || canRazas || canAuditoria;

	return (
		<div className="space-y-6 sm:space-y-10 py-6 animate-fade-in text-foreground">
			{/* Bienvenida */}
			<section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-6 pb-4 sm:pb-6 border-b border-border">
				<div className="space-y-1 text-left">
					<h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight md:text-4xl">
						¡Hola, {user?.name}!
					</h1>
					<p className="text-muted-foreground text-xs sm:text-sm md:text-base">
						Bienvenido de vuelta. Aquí tienes el estado actual del rancho
						ganadero.
					</p>
				</div>
				<div className="flex items-center gap-3">
					<Badge
						variant={user?.role === "ADMIN" ? "default" : "secondary"}
						className="px-3 py-1 font-semibold text-xs tracking-wider gap-1.5 flex items-center"
					>
						{user?.role === "ADMIN" ? (
							<ShieldCheck className="h-3.5 w-3.5" />
						) : (
							<User className="h-3.5 w-3.5" />
						)}
						{user?.role || "USER"}
					</Badge>
				</div>
			</section>

			{/* Resumen Analítico y KPIs */}
			<section className="space-y-6">
				{isLoadingResumen ? (
					<div className="flex items-center justify-center py-10 gap-2 text-sm text-muted-foreground border border-border rounded-xl bg-card/40">
						<Loader2 className="size-4 animate-spin text-primary" />
						Cargando métricas del rancho...
					</div>
				) : isErrorResumen ? (
					<ListaEstado
						isLoading={false}
						isError={true}
						onRetry={() => void refetchResumen()}
					/>
				) : resumen ? (
					<>
						<DashboardKpiGrid totales={resumen.totales} />
						<DashboardCharts resumen={resumen} />
					</>
				) : null}
			</section>

			{/* Tarjetas de operaciones */}
			<section className="space-y-6">
				<h2 className="text-xl font-bold tracking-tight text-left flex items-center gap-2">
					<ClipboardList className="h-5 w-5 text-primary" />
					Operaciones del Rancho
				</h2>

				<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
					{OPERATIONS_DATA.map((op) => {
						const Icon = op.icon;
						const canRead = hasPermission(op.resource, op.readAction);

						if (!canRead) return null;

						return (
							<Card
								key={op.title}
								className="border border-border bg-card/45 hover:bg-card/85 transition-all duration-300 shadow-sm relative overflow-hidden group"
							>
								{/* Adorno visual superior */}
								<div className="absolute top-0 left-0 w-full h-[3px] bg-primary/20 group-hover:bg-primary transition-colors" />

								<CardHeader className="flex flex-row items-start justify-between pb-2">
									<div className="flex items-center gap-3">
										<div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
											<Icon className="size-5" />
										</div>
										<div className="text-left">
											<CardTitle className="text-base font-bold text-foreground">
												{op.title}
											</CardTitle>
											<Badge variant="outline" className="text-[10px] mt-1">
												{op.badge}
											</Badge>
										</div>
									</div>
								</CardHeader>

								<CardContent className="space-y-4">
									<p className="text-muted-foreground text-sm text-left leading-relaxed">
										{op.description}
									</p>
									<div className="flex gap-3 justify-end pt-2">
										<Button
											size="sm"
											nativeButton={false}
											render={<Link to={op.href} />}
											className="h-8 gap-1.5 cursor-pointer text-xs"
										>
											Ver Registros
											<ArrowUpRight className="h-3 w-3" />
										</Button>
									</div>
								</CardContent>
							</Card>
						);
					})}
				</div>
			</section>

			{/* Panel Administrativo */}
			{showAdminSection && (
				<section className="space-y-6 pt-6 border-t border-border animate-fade-in">
					<h2 className="text-xl font-bold tracking-tight text-left flex items-center gap-2 text-foreground">
						<ShieldAlert className="h-5 w-5 text-amber-500" />
						Panel de Administración del Sistema
					</h2>

					<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
						{canUsers && (
							<>
								{/* Gestión de Usuarios */}
								<Card className="border border-border bg-amber-500/5 shadow-sm relative overflow-hidden group">
									<div className="absolute top-0 left-0 w-full h-[3px] bg-amber-500/40" />
									<CardHeader className="flex flex-row items-center gap-3 pb-2">
										<div className="size-10 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
											<Users className="size-5" />
										</div>
										<div className="text-left">
											<CardTitle className="text-base font-bold text-foreground">
												Gestión de Usuarios
											</CardTitle>
											<CardDescription className="text-xs text-muted-foreground">
												Crea, edita y administra accesos
											</CardDescription>
										</div>
									</CardHeader>
									<CardContent className="space-y-4">
										<p className="text-muted-foreground text-sm text-left leading-relaxed">
											Accede al control total de personal, define quién puede
											operar y visualiza bitácoras de actividad.
										</p>
										<div className="flex justify-end pt-2">
											<Button
												variant="outline"
												size="sm"
												nativeButton={false}
												render={<Link to="/dashboard/usuarios" />}
												className="h-8 gap-1.5 text-xs border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 cursor-pointer"
											>
												Administrar Usuarios
												<ArrowUpRight className="h-3 w-3" />
											</Button>
										</div>
									</CardContent>
								</Card>

								{/* Roles y Permisos */}
								<Card className="border border-border bg-amber-500/5 shadow-sm relative overflow-hidden group">
									<div className="absolute top-0 left-0 w-full h-[3px] bg-amber-500/40" />
									<CardHeader className="flex flex-row items-center gap-3 pb-2">
										<div className="size-10 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
											<ShieldCheck className="size-5" />
										</div>
										<div className="text-left">
											<CardTitle className="text-base font-bold text-foreground">
												Roles y Permisos
											</CardTitle>
											<CardDescription className="text-xs text-muted-foreground">
												Configuración de seguridad
											</CardDescription>
										</div>
									</CardHeader>
									<CardContent className="space-y-4">
										<p className="text-muted-foreground text-sm text-left leading-relaxed">
											Administra la matriz de permisos atómicos y gestiona
											excepciones por usuario para restringir acciones críticas.
										</p>
										<div className="flex justify-end pt-2">
											<Button
												variant="outline"
												size="sm"
												nativeButton={false}
												render={<Link to="/dashboard/usuarios/permisos" />}
												className="h-8 gap-1.5 text-xs border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 cursor-pointer"
											>
												Ver Permisos
												<ArrowUpRight className="h-3 w-3" />
											</Button>
										</div>
									</CardContent>
								</Card>
							</>
						)}

						{canRazas && (
							<Card className="border border-border bg-amber-500/5 shadow-sm relative overflow-hidden group">
								<div className="absolute top-0 left-0 w-full h-[3px] bg-amber-500/40" />
								<CardHeader className="flex flex-row items-center gap-3 pb-2">
									<div className="size-10 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
										<Dna className="size-5" />
									</div>
									<div className="text-left">
										<CardTitle className="text-base font-bold text-foreground">
											Catálogo de Razas
										</CardTitle>
										<CardDescription className="text-xs text-muted-foreground">
											Parámetro global de la app
										</CardDescription>
									</div>
								</CardHeader>
								<CardContent className="space-y-4">
									<p className="text-muted-foreground text-sm text-left leading-relaxed">
										Administra el catálogo de razas bovinas permitidas en el
										sistema para homogeneizar el registro de animales.
									</p>
									<div className="flex justify-end pt-2">
										<Button
											variant="outline"
											size="sm"
											nativeButton={false}
											render={<Link to="/dashboard/razas" />}
											className="h-8 gap-1.5 text-xs border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 cursor-pointer"
										>
											Gestionar Razas
											<ArrowUpRight className="h-3 w-3" />
										</Button>
									</div>
								</CardContent>
							</Card>
						)}

						{canAuditoria && (
							<Card className="border border-border bg-amber-500/5 shadow-sm relative overflow-hidden group">
								<div className="absolute top-0 left-0 w-full h-[3px] bg-amber-500/40" />
								<CardHeader className="flex flex-row items-center gap-3 pb-2">
									<div className="size-10 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
										<ScrollText className="size-5" />
									</div>
									<div className="text-left">
										<CardTitle className="text-base font-bold text-foreground">
											Auditoría
										</CardTitle>
										<CardDescription className="text-xs text-muted-foreground">
											Bitácora de operaciones
										</CardDescription>
									</div>
								</CardHeader>
								<CardContent className="space-y-4">
									<p className="text-muted-foreground text-sm text-left leading-relaxed">
										Consulta el registro cronológico de altas, ediciones y
										eliminaciones realizadas por cada usuario.
									</p>
									<div className="flex justify-end pt-2">
										<Button
											variant="outline"
											size="sm"
											nativeButton={false}
											render={<Link to="/dashboard/auditoria" />}
											className="h-8 gap-1.5 text-xs border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 cursor-pointer"
										>
											Ver Auditoría
											<ArrowUpRight className="h-3 w-3" />
										</Button>
									</div>
								</CardContent>
							</Card>
						)}
					</div>
				</section>
			)}
		</div>
	);
}
