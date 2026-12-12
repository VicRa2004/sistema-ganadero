import { useEffect, useState } from "react";
import { Loader2, QrCode } from "lucide-react";
import { CampoTexto } from "@/components/CampoTexto";
import { Button } from "@/components/ui/button";
import {
	useActivarDosFactores,
	useConfigurarDosFactores,
} from "@/modules/auth/hooks/useDosFactores";
import type { ActivacionDosFactores } from "@/modules/auth/types";

interface Props {
	/** Durante el login (ADMIN obligado); sin él se usa la sesión actual */
	tokenDesafio?: string;
	onActivado: (resultado: ActivacionDosFactores) => void;
}

/** Genera el secreto, muestra el QR y activa el 2FA con el primer código de la app. */
export function ConfigurarDosFactores({ tokenDesafio, onActivado }: Props) {
	const configurar = useConfigurarDosFactores();
	const activar = useActivarDosFactores();
	const [qr, setQr] = useState<string | null>(null);
	const [codigo, setCodigo] = useState("");
	const config = configurar.data;
	const codigoValido = /^\d{6}$/.test(codigo.trim());

	useEffect(() => {
		if (!config) return;
		let vigente = true;
		import("qrcode")
			.then(({ default: QRCode }) =>
				QRCode.toDataURL(config.otpauthUri, { margin: 1, width: 192 }),
			)
			.then((url) => vigente && setQr(url));
		return () => {
			vigente = false;
		};
	}, [config]);

	if (!config) {
		return (
			<div className="space-y-3">
				<p className="text-sm text-muted-foreground">
					Necesitas una app autenticadora (Google Authenticator, Microsoft
					Authenticator, 1Password…) en tu móvil.
				</p>
				<Button
					type="button"
					onClick={() => configurar.mutate(tokenDesafio)}
					disabled={configurar.isPending}
					className="cursor-pointer"
				>
					{configurar.isPending ? (
						<Loader2 className="animate-spin" />
					) : (
						<QrCode />
					)}
					Generar código QR
				</Button>
			</div>
		);
	}

	return (
		<form
			noValidate
			className="space-y-4"
			onSubmit={(e) => {
				e.preventDefault();
				if (!codigoValido) return;
				activar.mutate(
					{ tokenDesafio, codigo: codigo.trim() },
					{ onSuccess: onActivado },
				);
			}}
		>
			<p className="text-sm text-muted-foreground">
				Escanea el código con tu app y escribe el código de 6 dígitos que te
				muestre.
			</p>
			{qr ? (
				<img
					src={qr}
					alt="Código QR para la app autenticadora"
					className="size-48 rounded-lg border border-border bg-white p-2"
				/>
			) : (
				<Loader2 className="size-6 animate-spin text-muted-foreground" />
			)}
			<p className="text-xs text-muted-foreground break-all">
				¿No puedes escanearlo? Introduce esta clave:{" "}
				<code className="font-mono text-foreground">{config.secreto}</code>
			</p>
			<CampoTexto
				id="codigo-activacion-2fa"
				label="Código de 6 dígitos"
				inputMode="numeric"
				autoComplete="one-time-code"
				maxLength={6}
				value={codigo}
				onChange={(e) => setCodigo(e.target.value)}
				disabled={activar.isPending}
			/>
			<Button
				type="submit"
				disabled={activar.isPending || !codigoValido}
				className="cursor-pointer"
			>
				{activar.isPending && <Loader2 className="animate-spin" />}
				Activar verificación en dos pasos
			</Button>
		</form>
	);
}
