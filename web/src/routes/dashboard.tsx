import {
	createFileRoute,
	Outlet,
	redirect,
	useLocation,
} from "@tanstack/react-router";
import { useAuthStore } from "@/modules/auth/store/authStore";
import { SinRancho } from "@/components/organizacion/SinRancho";
import { Sidebar } from "@/components/Sidebar";
import { necesitaRancho } from "@/modules/organizacion/hooks/useAccesoMenu";
import { asegurarRancho } from "@/modules/organizacion/services/ranchoActivo";

export const Route = createFileRoute("/dashboard")({
	beforeLoad: async ({ context }) => {
		if (!context.auth.isAuthenticated) {
			throw redirect({ to: "/login" });
		}
		await asegurarRancho(context.queryClient);
	},
	component: DashboardLayout,
});

function DashboardLayout() {
	const isAuthenticated = useAuthStore((state) => !!state.accessToken);

	const organizacionId = useAuthStore((state) => state.organizacionId);
	const { pathname } = useLocation();

	if (!isAuthenticated) return null;

	return (
		// Compensar el padding de <main> en __root.tsx para que el layout conecte directamente con el navbar
		<div className="-my-8 -mx-4 sm:-mx-6 lg:-mx-8 flex flex-col min-h-[calc(100vh-4rem)]">
			{/* Layout de dos columnas (sidebar + contenido) */}
			<div className="flex flex-1 min-h-0">
				{/* Sidebar fijo — solo visible desde md */}
				<Sidebar />

				{/* Área de contenido principal */}
				{/* Sin padding superior: cada página ya trae el suyo */}
				<div className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 pb-8">
					{/* key: al cambiar de rancho no sobrevive nada de la pantalla anterior */}
					{organizacionId === null && necesitaRancho(pathname) ? (
						<SinRancho />
					) : (
						<Outlet key={organizacionId} />
					)}
				</div>
			</div>
		</div>
	);
}
