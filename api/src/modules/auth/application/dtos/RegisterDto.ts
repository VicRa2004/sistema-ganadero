export interface RegisterDto {
	/** Token de la invitación: fija el correo, el rancho y el rol. */
	token: string;
	name: string;
	password: string;
}
