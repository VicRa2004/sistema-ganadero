import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
	Activity,
	Building2,
	Calendar,
	Command,
	Database,
	Dna,
	DollarSign,
	Heart,
	Layers,
	LayoutDashboard,
	ScrollText,
	Search,
	Shield,
	Sprout,
	Stethoscope,
	Trash,
	UserCheck,
	UserRound,
	Users,
	UsersRound,
	Warehouse,
	Wheat,
	type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAccesoMenu } from "@/modules/organizacion/hooks/useAccesoMenu";
import { cn } from "@/lib/utils";

interface DestinoComando {
	label: string;
	grupo: string;
	href: string;
	resource: string;
	icon: LucideIcon;
	keywords?: string;
}

const DESTINOS: DestinoComando[] = [
	{
		label: "Dashboard",
		grupo: "General",
		href: "/dashboard",
		resource: "",
		icon: LayoutDashboard,
		keywords: "inicio resumen kpi",
	},
	{
		label: "Mi Perfil",
		grupo: "General",
		href: "/dashboard/perfil",
		resource: "",
		icon: UserRound,
		keywords: "cuenta contraseña notificaciones",
	},
	{
		label: "Papelera",
		grupo: "General",
		href: "/dashboard/papelera",
		resource: "",
		icon: Trash,
		keywords: "eliminados restaurar",
	},
	{
		label: "Miembros",
		grupo: "General",
		href: "/dashboard/miembros",
		resource: "",
		icon: UsersRound,
		keywords: "invitar equipo rancho roles",
	},
	{
		label: "Ganado",
		grupo: "Operaciones",
		href: "/dashboard/ganado",
		resource: "ganado",
		icon: Sprout,
		keywords: "animales vacas toros pesaje arete",
	},
	{
		label: "Lotes",
		grupo: "Operaciones",
		href: "/dashboard/lotes",
		resource: "lotes",
		icon: Layers,
		keywords: "hatos engorda traslado masivo",
	},
	{
		label: "Reproducción",
		grupo: "Operaciones",
		href: "/dashboard/reproduccion",
		resource: "reproduccion",
		icon: Heart,
		keywords: "monta parto gestacion inseminacion",
	},
	{
		label: "Terrenos",
		grupo: "Operaciones",
		href: "/dashboard/terrenos",
		resource: "terreno",
		icon: Warehouse,
		keywords: "potreros mapa rotacion ranchos",
	},
	{
		label: "Propietarios",
		grupo: "Operaciones",
		href: "/dashboard/propietarios",
		resource: "propietario",
		icon: Users,
		keywords: "duenos fierro marca",
	},
	{
		label: "Calendario Sanitario",
		grupo: "Sanidad",
		href: "/dashboard/calendario-sanitario",
		resource: "sesiones-sanitarias",
		icon: Calendar,
		keywords: "agenda planes vacunacion",
	},
	{
		label: "Sesiones Sanitarias",
		grupo: "Sanidad",
		href: "/dashboard/sesiones-sanitarias",
		resource: "sesiones-sanitarias",
		icon: Activity,
		keywords: "vacunas desparasitacion campana",
	},
	{
		label: "Tratamientos Médicos",
		grupo: "Sanidad",
		href: "/dashboard/tratamientos-medicos",
		resource: "tratamientos-medicos",
		icon: Stethoscope,
		keywords: "enfermedad dosis prescripcion",
	},
	{
		label: "Veterinarios",
		grupo: "Sanidad",
		href: "/dashboard/veterinarios",
		resource: "veterinarios",
		icon: UserCheck,
		keywords: "medicos cedula",
	},
	{
		label: "Inventario de Insumos",
		grupo: "Insumos",
		href: "/dashboard/insumos",
		resource: "inventario-insumos",
		icon: Database,
		keywords: "stock medicamentos alimento kardex",
	},
	{
		label: "Alimentación",
		grupo: "Insumos",
		href: "/dashboard/alimentacion",
		resource: "alimentacion",
		icon: Wheat,
		keywords: "raciones autonomia dieta",
	},
	{
		label: "Comercial y Costos",
		grupo: "Finanzas",
		href: "/dashboard/comercial",
		resource: "comercial",
		icon: DollarSign,
		keywords: "ventas compras gastos rentabilidad",
	},
	{
		label: "Ranchos",
		grupo: "Administración",
		href: "/dashboard/ranchos",
		resource: "",
		icon: Building2,
		keywords: "organizaciones alta dueno",
	},
	{
		label: "Usuarios",
		grupo: "Administración",
		href: "/dashboard/usuarios",
		resource: "users",
		icon: Shield,
		keywords: "permisos roles cuentas",
	},
	{
		label: "Razas",
		grupo: "Administración",
		href: "/dashboard/razas",
		resource: "razas",
		icon: Dna,
		keywords: "catalogo bovino",
	},
	{
		label: "Auditoría",
		grupo: "Administración",
		href: "/dashboard/auditoria",
		resource: "auditoria",
		icon: ScrollText,
		keywords: "bitacora historial cambios",
	},
];

/** Paleta de comandos rápida (Ctrl+K / Cmd+K) para navegar módulos o buscar aretes. */
export function CommandPalette() {
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const [activeIndex, setActiveIndex] = useState(0);
	const navigate = useNavigate();
	const { visible, permitido } = useAccesoMenu();

	const canSearchGanado = visible("/dashboard/ganado") && permitido("ganado");

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
				e.preventDefault();
				setActiveIndex(0);
				setOpen((prev) => !prev);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);

	const disponibles = useMemo(
		() => DESTINOS.filter((d) => visible(d.href) && permitido(d.resource)),
		[visible, permitido],
	);

	const filtrados = useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return disponibles;
		return disponibles.filter(
			(d) =>
				d.label.toLowerCase().includes(q) ||
				d.grupo.toLowerCase().includes(q) ||
				(d.keywords?.toLowerCase().includes(q) ?? false),
		);
	}, [disponibles, query]);

	const trimmedQuery = query.trim();
	const mostrarBuscarArete = canSearchGanado && trimmedQuery.length > 0;
	const totalOpciones = filtrados.length + (mostrarBuscarArete ? 1 : 0);

	const ejecutarOpcion = (index: number) => {
		if (mostrarBuscarArete && index === filtrados.length) {
			navigate({
				to: "/dashboard/ganado",
				search: { identificador: trimmedQuery },
			});
			setOpen(false);
			setQuery("");
			setActiveIndex(0);
			return;
		}
		const destino = filtrados[index];
		if (!destino) return;
		navigate({ to: destino.href });
		setOpen(false);
		setQuery("");
		setActiveIndex(0);
	};

	return (
		<>
			<Button
				type="button"
				variant="outline"
				size="sm"
				onClick={() => {
					setActiveIndex(0);
					setOpen(true);
				}}
				aria-label="Abrir navegación rápida (Ctrl+K)"
				className="hidden md:inline-flex h-9 gap-2 px-2.5 text-xs text-muted-foreground hover:text-foreground"
			>
				<Command className="size-3.5" />
				<span>Ir a...</span>
				<kbd className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-mono">
					Ctrl K
				</kbd>
			</Button>

			<Dialog
				open={open}
				onOpenChange={(next) => {
					setOpen(next);
					setActiveIndex(0);
					if (!next) setQuery("");
				}}
			>
				<DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden">
					<DialogHeader className="sr-only">
						<DialogTitle>Navegación rápida</DialogTitle>
						<DialogDescription>
							Busca un módulo del sistema o un arete de ganado.
						</DialogDescription>
					</DialogHeader>

					<div className="flex items-center border-b border-border px-3">
						<Search className="size-4 text-muted-foreground shrink-0" />
						<Input
							autoFocus
							value={query}
							onChange={(e) => {
								setQuery(e.target.value);
								setActiveIndex(0);
							}}
							onKeyDown={(e) => {
								if (totalOpciones === 0) return;
								if (e.key === "ArrowDown") {
									e.preventDefault();
									setActiveIndex((i) => (i + 1) % totalOpciones);
								} else if (e.key === "ArrowUp") {
									e.preventDefault();
									setActiveIndex(
										(i) => (i - 1 + totalOpciones) % totalOpciones,
									);
								} else if (e.key === "Enter") {
									e.preventDefault();
									ejecutarOpcion(activeIndex);
								}
							}}
							placeholder="Ir a un módulo o buscar arete..."
							aria-label="Buscar módulo o arete"
							className="h-12 border-0 shadow-none focus-visible:ring-0 text-sm"
						/>
					</div>

					<div className="max-h-80 overflow-y-auto p-2 space-y-1">
						{totalOpciones === 0 ? (
							<p className="py-6 text-center text-sm text-muted-foreground">
								Sin resultados para &ldquo;{query}&rdquo;.
							</p>
						) : (
							<>
								{filtrados.map((item, idx) => {
									const Icon = item.icon;
									const activo = idx === activeIndex;
									return (
										<button
											key={item.href}
											type="button"
											onMouseEnter={() => setActiveIndex(idx)}
											onClick={() => ejecutarOpcion(idx)}
											className={cn(
												"w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm text-left transition-colors",
												activo
													? "bg-primary/10 text-primary font-medium"
													: "text-foreground hover:bg-muted/60",
											)}
										>
											<span className="flex items-center gap-2.5 min-w-0">
												<Icon className="size-4 shrink-0" />
												<span className="truncate">{item.label}</span>
											</span>
											<span className="text-[11px] text-muted-foreground shrink-0">
												{item.grupo}
											</span>
										</button>
									);
								})}
								{mostrarBuscarArete && (
									<button
										type="button"
										onMouseEnter={() => setActiveIndex(filtrados.length)}
										onClick={() => ejecutarOpcion(filtrados.length)}
										className={cn(
											"w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm text-left transition-colors border-t border-border/60 mt-1 pt-2.5",
											activeIndex === filtrados.length
												? "bg-primary/10 text-primary font-medium"
												: "text-foreground hover:bg-muted/60",
										)}
									>
										<span className="flex items-center gap-2.5 min-w-0">
											<Search className="size-4 shrink-0" />
											<span className="truncate">
												Buscar arete &ldquo;{trimmedQuery}&rdquo; en Ganado
											</span>
										</span>
										<span className="text-[11px] text-muted-foreground shrink-0">
											Enter
										</span>
									</button>
								)}
							</>
						)}
					</div>
				</DialogContent>
			</Dialog>
		</>
	);
}
