import { useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { CampoTexto } from "@/components/CampoTexto";
import { Button } from "@/components/ui/button";
import {
	useEntrarTrasActivar,
	useVerificarDosFactores,
} from "@/modules/auth/hooks/useDosFactores";
import type {
	ActivacionDosFactores,
	DesafioDosFactores,
} from "@/modules/auth/types";
import { CodigosRecuperacion } from "./CodigosRecuperacion";
import { ConfigurarDosFactores } from "./ConfigurarDosFactores";

interface Props {
	desafio: DesafioDosFactores;
	onCancelar: () => void;
}

/** Segundo paso del login: pedir el código o, si es un ADMIN sin 2FA, activarlo. */
export function PasoDosFactores({ desafio, onCancelar }: Props) {
	const verificar = useVerificarDosFactores();
	const entrar = useEntrarTrasActivar();
	const [codigo, setCodigo] = useState("");
	const [activacion, setActivacion] = useState<ActivacionDosFactores | null>(
		null,
	);

	if (activacion) {
		const { accessToken, user } = activacion;
		return (
			<CodigosRecuperacion
				codigos={activacion.codigosRecuperacion}
				textoContinuar="Ya los guardé, entrar"
				isPending={entrar.isPending}
				onContinuar={() =>
					accessToken && user && entrar.mutate({ accessToken, user })
				}
			/>
		);
	}

	const volver = (
		<Button
			type="button"
			variant="ghost"
			className="cursor-pointer"
			onClick={onCancelar}
		>
			Volver
		</Button>
	);

	if (desafio.requiere2fa === "configurar") {
		return (
			<div className="space-y-4 text-left">
				<div className="flex items-center gap-2">
					<ShieldCheck className="size-5 text-primary" />
					<h2 className="font-semibold">Activa la verificación en dos pasos</h2>
				</div>
				<p className="text-sm text-muted-foreground">
					Es obligatoria para las cuentas de administrador.
				</p>
				<ConfigurarDosFactores
					tokenDesafio={desafio.tokenDesafio}
					onActivado={setActivacion}
				/>
				{volver}
			</div>
		);
	}

	return (
		<form
			noValidate
			className="space-y-4 text-left"
			onSubmit={(e) => {
				e.preventDefault();
				if (codigo.trim().length < 6) return;
				verificar.mutate({
					tokenDesafio: desafio.tokenDesafio,
					codigo: codigo.trim(),
				});
			}}
		>
			<p className="text-sm text-muted-foreground">
				Escribe el código de 6 dígitos de tu app autenticadora o uno de tus
				códigos de recuperación.
			</p>
			<CampoTexto
				id="codigo-2fa"
				label="Código de verificación"
				autoComplete="one-time-code"
				autoFocus
				maxLength={20}
				value={codigo}
				onChange={(e) => setCodigo(e.target.value)}
				disabled={verificar.isPending}
			/>
			<div className="flex gap-2">
				<Button
					type="submit"
					className="flex-1 cursor-pointer"
					disabled={verificar.isPending || codigo.trim().length < 6}
				>
					{verificar.isPending && <Loader2 className="animate-spin" />}
					Verificar
				</Button>
				{volver}
			</div>
		</form>
	);
}
