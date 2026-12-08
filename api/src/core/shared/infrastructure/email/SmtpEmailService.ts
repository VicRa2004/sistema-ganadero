import nodemailer from "nodemailer";
import { injectable } from "tsyringe";
import { env } from "@/core/config/env";
import { logger } from "@/core/config/logger";
import type { Correo, EmailService } from "../../domain/services/EmailService";

@injectable()
export class SmtpEmailService implements EmailService {
	private readonly transporte = env.SMTP_HOST
		? nodemailer.createTransport({
				host: env.SMTP_HOST,
				port: env.SMTP_PORT,
				secure: env.SMTP_PORT === 465,
				auth: env.SMTP_USER
					? { user: env.SMTP_USER, pass: env.SMTP_PASS }
					: undefined,
			})
		: null;

	async enviar(correo: Correo): Promise<void> {
		if (!this.transporte) {
			// Sin SMTP (dev): el enlace queda en el log para poder probar el flujo
			const nivel = env.isProd ? "warn" : "info";
			logger[nivel](`SMTP no configurado; correo a ${correo.para} no enviado`, {
				asunto: correo.asunto,
				...(env.isProd ? {} : { texto: correo.texto }),
			});
			return;
		}
		await this.transporte.sendMail({
			from: env.SMTP_FROM,
			to: correo.para,
			subject: correo.asunto,
			text: correo.texto,
		});
	}
}
