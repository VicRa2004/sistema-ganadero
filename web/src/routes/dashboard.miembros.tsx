import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { MailX, UserMinus, UserPlus, UsersRound } from "lucide-react";
import { z } from "zod";
import { CampoSelect, SELECT_FIELD_CLASS } from "@/components/CampoSelect";
import { CampoTexto } from "@/components/CampoTexto";
import { ConfirmarDialog } from "@/components/ConfirmarDialog";
import { ListaEstado } from "@/components/ListaEstado";
import { Badge } from "@/components/ui/badge";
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
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/modules/auth/store/authStore";
import {
	useCambiarRolMiembro,
	useExpulsarMiembro,
	useInvitarMiembro,
	useListarInvitaciones,
	useListarMiembros,
	useRevocarInvitacion,
} from "@/modules/organizacion/hooks/useMiembros";
import { useMisRanchos } from "@/modules/organizacion/hooks/useRanchos";
import { misRanchosQuery } from "@/modules/organizacion/services/ranchoActivo";
import {
	ETIQUETA_ROL,
	type MiembroDto,
	ROLES_MIEMBRO,
	type RolMiembro,
	rolesGestionables,
} from "@/modules/organizacion/types";

export const Route = createFileRoute("/dashboard/miembros")({
	beforeLoad: ({ context }) => {
		// El layout ya cargó los ranchos; la API vuelve a comprobar el rol
		const { organizacionId } = useAuthStore.getState();
		const activo = context.queryClient
			.getQueryData(misRanchosQuery.queryKey)
			?.find((r) => r.id === organizacionId);
		if (rolesGestionables(activo?.rol).length === 0) {
			throw redirect({ to: "/dashboard" });
		}
	},
	component: MiembrosComponent,
});

const invitarSchema = z.object({
	email: z.email("Introduce un correo electrónico válido."),
	rol: z.enum(ROLES_MIEMBRO),
});

function InvitarForm({
	roles,
	onClose,
}: {
	roles: readonly RolMiembro[];
	onClose: () => void;
}) {
	const { mutate: invitar, isPending } = useInvitarMiembro();
	const form = useForm({
		defaultValues: { email: "", rol: "MIEMBRO" as RolMiembro },
		validators: { onChange: invitarSchema },
		onSubmit: ({ value }) =>
			invitar(
				{ email: value.email.trim(), rol: value.rol },
				{ onSuccess: onClose },
			),
	});

	return (
		<form
			noValidate
			onSubmit={(e) => handleFormSubmitWithFocus(e, form.handleSubmit)}
			className="space-y-4 py-2"
		>
			<form.Field name="email">
				{(field) => (
					<CampoTexto
						id="invitar-email"
						type="email"
						autoComplete="off"
						label="Correo electrónico"
						value={field.state.value}
						onBlur={field.handleBlur}
						onChange={(e) => field.handleChange(e.target.value)}
						errors={getVisibleFieldErrors(field.state.meta)}
						disabled={isPending}
					/>
				)}
			</form.Field>
			<form.Field name="rol">
				{(field) => (
					<CampoSelect
						id="invitar-rol"
						label="Rol en el rancho"
						value={field.state.value}
						onBlur={field.handleBlur}
						onChange={(e) => field.handleChange(e.target.value as RolMiembro)}
						disabled={isPending}
					>
						{roles.map((r) => (
							<option key={r} value={r}>
								{ETIQUETA_ROL[r]}
							</option>
						))}
					</CampoSelect>
				)}
			</form.Field>
			<div className="flex justify-end gap-2">
				<Button type="button" variant="outline" onClick={onClose}>
					Cancelar
				</Button>
				<Button type="submit" disabled={isPending}>
					{isPending ? "Enviando..." : "Enviar invitación"}
				</Button>
			</div>
		</form>
	);
}

function MiembrosComponent() {
	const miId = useAuthStore((s) => s.user?.id);
	const { activo } = useMisRanchos();
	const roles = rolesGestionables(activo?.rol);
	const [invitando, setInvitando] = useState(false);
	const [expulsar, setExpulsar] = useState<MiembroDto | null>(null);

	const miembros = useListarMiembros();
	const invitaciones = useListarInvitaciones();
	const { mutate: cambiarRol, isPending: cambiando } = useCambiarRolMiembro();
	const { mutate: borrar, isPending: expulsando } = useExpulsarMiembro();
	const { mutate: revocar, isPending: revocando } = useRevocarInvitacion();

	return (
		<div className="space-y-8 py-6 animate-fade-in">
			<section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
				<div className="flex items-center gap-3">
					<div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
						<UsersRound className="size-5" />
					</div>
					<div className="text-left">
						<h1 className="text-2xl font-extrabold tracking-tight">Miembros</h1>
						<p className="text-sm text-muted-foreground">
							Quién trabaja en {activo?.nombre}
						</p>
					</div>
				</div>
				<Button onClick={() => setInvitando(true)} className="gap-2">
					<UserPlus className="size-4" />
					Invitar
				</Button>
			</section>

			<ListaEstado
				isLoading={miembros.isLoading}
				isError={miembros.isError}
				onRetry={miembros.refetch}
			/>
			{miembros.data && (
				<div className="overflow-x-auto rounded-xl border border-border">
					<Table className="min-w-[550px]">
						<TableHeader>
							<TableRow>
								<TableHead>Nombre</TableHead>
								<TableHead>Correo</TableHead>
								<TableHead>Rol</TableHead>
								<TableHead className="w-24 text-right">Acciones</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{miembros.data.map((m) => {
								const gestionable =
									m.usuarioId !== miId && roles.includes(m.rol);
								return (
									<TableRow key={m.usuarioId}>
										<TableCell className="font-medium">
											{m.nombre}
											{m.usuarioId === miId && " (tú)"}
											{!m.activo && (
												<Badge variant="outline" className="ml-2">
													Cuenta inactiva
												</Badge>
											)}
										</TableCell>
										<TableCell>{m.email}</TableCell>
										<TableCell>
											{gestionable ? (
												<select
													aria-label={`Rol de ${m.nombre}`}
													value={m.rol}
													disabled={cambiando}
													onChange={(e) =>
														cambiarRol({
															usuarioId: m.usuarioId,
															rol: e.target.value as RolMiembro,
														})
													}
													className={cn(SELECT_FIELD_CLASS, "w-40")}
												>
													{roles.map((r) => (
														<option key={r} value={r}>
															{ETIQUETA_ROL[r]}
														</option>
													))}
												</select>
											) : (
												<Badge variant="secondary">{ETIQUETA_ROL[m.rol]}</Badge>
											)}
										</TableCell>
										<TableCell className="text-right">
											{gestionable && (
												<Button
													variant="ghost"
													size="icon"
													aria-label={`Expulsar a ${m.nombre}`}
													onClick={() => setExpulsar(m)}
												>
													<UserMinus className="size-4" />
												</Button>
											)}
										</TableCell>
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				</div>
			)}

			<section className="space-y-3 text-left">
				<h2 className="font-semibold">Invitaciones pendientes</h2>
				<ListaEstado
					isLoading={invitaciones.isLoading}
					isError={invitaciones.isError}
					onRetry={invitaciones.refetch}
				/>
				{invitaciones.data?.length === 0 && (
					<p className="text-sm text-muted-foreground">
						No hay invitaciones por aceptar.
					</p>
				)}
				{!!invitaciones.data?.length && (
					<ul className="divide-y divide-border rounded-xl border border-border">
						{invitaciones.data.map((i) => (
							<li
								key={i.id}
								className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
							>
								<div className="min-w-0">
									<p className="truncate font-medium">{i.email}</p>
									<p className="text-xs text-muted-foreground">
										{ETIQUETA_ROL[i.rol]} · invitó {i.creadaPor} · caduca el{" "}
										{new Date(i.expiraEn).toLocaleDateString()}
									</p>
								</div>
								{roles.includes(i.rol) && (
									<Button
										variant="ghost"
										size="icon"
										aria-label={`Anular la invitación de ${i.email}`}
										disabled={revocando}
										onClick={() => revocar(i.id)}
									>
										<MailX className="size-4" />
									</Button>
								)}
							</li>
						))}
					</ul>
				)}
			</section>

			<Dialog open={invitando} onOpenChange={setInvitando}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>Invitar al rancho</DialogTitle>
						<DialogDescription>
							Recibirá un correo con un enlace que vale 7 días y solo sirve una
							vez.
						</DialogDescription>
					</DialogHeader>
					{invitando && (
						<InvitarForm roles={roles} onClose={() => setInvitando(false)} />
					)}
				</DialogContent>
			</Dialog>

			<ConfirmarDialog
				open={!!expulsar}
				onOpenChange={(o) => !o && setExpulsar(null)}
				titulo="¿Expulsar del rancho?"
				accion="Expulsar"
				descripcion={
					<>
						<span className="font-semibold text-foreground">
							{expulsar?.nombre}
						</span>{" "}
						perderá el acceso al momento. Lo que registró se conserva.
					</>
				}
				isPending={expulsando}
				onConfirm={() =>
					expulsar &&
					borrar(expulsar.usuarioId, { onSuccess: () => setExpulsar(null) })
				}
			/>
		</div>
	);
}
