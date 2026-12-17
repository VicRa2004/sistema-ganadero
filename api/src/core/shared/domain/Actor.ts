import { BaseError } from "./error/BaseError";

/** Usuario autenticado que ejecuta una operación, dentro de su rancho activo. */
export interface Actor {
	id: number;
	/** Rol global de la cuenta: ADMIN administra la plataforma, no los ranchos ajenos. */
	role: string;
	/** Rancho activo, ya validado contra la membresía por `AuthMiddleware.handleRancho`. */
	organizacionId: number;
}

/** Administrador de la plataforma. No da acceso a los datos de ranchos de los que no es miembro. */
export const esAdmin = (actor: { role: string }): boolean =>
	actor.role === "ADMIN";

/** Solo se accede a los recursos del rancho activo. */
export const puedeAcceder = (actor: Actor, organizacionIdDelRecurso: number) =>
	actor.organizacionId === organizacionIdDelRecurso;

/** Política de propiedad: lanza 403 con `mensaje` si el recurso no es del rancho activo. */
export function assertPuedeAcceder(
	actor: Actor,
	organizacionIdDelRecurso: number,
	mensaje: string,
): void {
	if (!puedeAcceder(actor, organizacionIdDelRecurso)) {
		throw new BaseError(mensaje, 403);
	}
}
