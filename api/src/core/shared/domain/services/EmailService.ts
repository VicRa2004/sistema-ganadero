export interface Correo {
	para: string;
	asunto: string;
	texto: string;
}

export interface EmailService {
	enviar(correo: Correo): Promise<void>;
}
