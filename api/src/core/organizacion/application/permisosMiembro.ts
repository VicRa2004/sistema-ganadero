import { BaseError } from "@/core/shared/domain/error/BaseError";
import type { Actor } from "@/core/shared/domain/Actor";
import type { OrganizacionRepository } from "../domain/repository/OrganizacionRepository";
import type { RolMiembro } from "../domain/RolMiembro";

/** Exige que el actor sea dueño o admin de su rancho activo (leído de la BD) y devuelve su rol. */
export async function exigirGestor(
	repository: OrganizacionRepository,
	actor: Actor,
): Promise<RolMiembro> {
	const rol = await repository.obtenerRol(actor.organizacionId, actor.id);
	if (rol !== "DUENO" && rol !== "ADMIN") {
		throw new BaseError(
			"Solo los dueños y administradores del rancho gestionan miembros",
			403,
		);
	}
	return rol;
}

/** Otorgar, quitar o modificar el rol de dueño está reservado a otro dueño. */
export function exigirDuenoPara(
	rolActor: RolMiembro,
	...rolesAfectados: RolMiembro[]
): void {
	if (rolActor !== "DUENO" && rolesAfectados.includes("DUENO")) {
		throw new BaseError("Solo un dueño puede gestionar a otro dueño", 403);
	}
}
