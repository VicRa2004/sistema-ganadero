# Organización (ranchos, miembros e invitaciones)

Cada rancho es una `organizacion`. Los datos de negocio llevan su `organizacionId` y solo se leen o modifican desde ese rancho. (`rancho.md` documenta otra cosa: los terrenos.)

## Rancho activo

- El cliente manda `X-Organizacion-Id`. El middleware comprueba en cada petición, contra la BD, que la cuenta sea miembro; el id del cliente nunca basta.
- Sin cabecera se usa el único rancho de la cuenta; con varios responde 400 y sin ninguno 403.
- Los rechazos por rancho llevan `error.details.motivo = "RANCHO"`, con lo que la web suelta el rancho y borra sus datos.
- Los catálogos (razas, motivos de baja), las cuentas y los permisos son globales.

## Roles

| Rol | Puede |
| --- | --- |
| `DUENO` | Todo lo de `ADMIN`, más nombrar, cambiar o expulsar a otros dueños |
| `ADMIN` | Invitar, cambiar el rol y expulsar a administradores y miembros |
| `MIEMBRO` | Trabajar con los datos del rancho según sus permisos |

Siempre queda al menos un dueño. El rol global `ADMIN` es de la plataforma: da de alta ranchos y ve la auditoría global, pero no los datos de un rancho del que no es miembro. Los permisos por recurso son de la cuenta, iguales en todos sus ranchos.

## Invitaciones

Token aleatorio guardado como hash, ligado al correo, de un solo uso y válido 7 días; solo viaja en el correo. Volver a invitar sustituye la anterior, y expulsar o degradar a quien invitó anula las suyas. Quien no tiene cuenta la crea desde el enlace; quien la tiene debe iniciar sesión con ese correo.

## Migración

Cada cuenta previa quedó como dueña de un rancho propio con el mismo id que la cuenta (`org_id = usr_id`). La web usa esa igualdad para enviar los registros offline guardados antes de la migración. Los registros de auditoría anteriores no tienen rancho y solo los ve el ADMIN de la plataforma.
