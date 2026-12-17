/** Roles fijos dentro de un rancho. Dueño y admin gestionan miembros; solo un dueño toca a otro dueño. */
export const ROLES_MIEMBRO = ["DUENO", "ADMIN", "MIEMBRO"] as const;

export type RolMiembro = (typeof ROLES_MIEMBRO)[number];
