-- Multi-rancho: cada dato de negocio pasa a pertenecer a una organización (rancho).
-- Todo va en una transacción: si algo no cuadra, la base queda como estaba.
BEGIN;

-- 1. Ranchos, miembros e invitaciones
CREATE TYPE "RolMiembro" AS ENUM ('DUENO', 'ADMIN', 'MIEMBRO');

CREATE TABLE "organizacion" (
    "org_id" SERIAL NOT NULL,
    "org_nombre" VARCHAR(150) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "organizacion_pkey" PRIMARY KEY ("org_id")
);
CREATE TABLE "miembro" (
    "mie_fkorganizacion" INTEGER NOT NULL,
    "mie_fkusuario" INTEGER NOT NULL,
    "mie_rol" "RolMiembro" NOT NULL DEFAULT 'MIEMBRO',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "miembro_pkey" PRIMARY KEY ("mie_fkorganizacion","mie_fkusuario")
);
CREATE TABLE "invitacion" (
    "inv_id" SERIAL NOT NULL,
    "inv_fkorganizacion" INTEGER NOT NULL,
    "inv_email" VARCHAR(128) NOT NULL,
    "inv_rol" "RolMiembro" NOT NULL,
    "inv_token_hash" VARCHAR(64) NOT NULL,
    "inv_expira_en" TIMESTAMP(3) NOT NULL,
    "inv_usada_en" TIMESTAMP(3),
    "inv_fkusuario" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitacion_pkey" PRIMARY KEY ("inv_id")
);

-- 2. Columnas nuevas, todavía opcionales
ALTER TABLE "audit_log" ADD COLUMN "aud_fkorganizacion" INTEGER;
ALTER TABLE "ganado" ADD COLUMN "gan_fkorganizacion" INTEGER;
ALTER TABLE "gasto" ADD COLUMN "gas_fkorganizacion" INTEGER;
ALTER TABLE "insumo" ADD COLUMN "ins_fkorganizacion" INTEGER;
ALTER TABLE "lote" ADD COLUMN "lot_fkorganizacion" INTEGER;
ALTER TABLE "notificacion" ADD COLUMN "not_fkorganizacion" INTEGER;
ALTER TABLE "plan_sanitario" ADD COLUMN "pln_fkorganizacion" INTEGER;
ALTER TABLE "propietario" ADD COLUMN "prop_fkorganizacion" INTEGER;
ALTER TABLE "racion_alimentacion" ADD COLUMN "rac_fkorganizacion" INTEGER;
ALTER TABLE "terreno" ADD COLUMN "terr_fkorganizacion" INTEGER;
ALTER TABLE "transaccion" ADD COLUMN "trn_fkorganizacion" INTEGER;
ALTER TABLE "veterinario" ADD COLUMN "vet_fkorganizacion" INTEGER;

-- 3. Backfill: un rancho por cada cuenta existente (también las inactivas y los ADMIN), que queda como
--    DUENO. Se reutiliza el id de la cuenta como id del rancho: así cada fila va al rancho de quien ya era
--    su dueño y nadie ve nada que no viera antes.
INSERT INTO "organizacion" ("org_id", "org_nombre", "updated_at")
SELECT "usr_id", left('Rancho de ' || "usr_nombre", 150), CURRENT_TIMESTAMP FROM "user";
SELECT setval(pg_get_serial_sequence('organizacion', 'org_id'), COALESCE(MAX("org_id"), 0) + 1, false) FROM "organizacion";

INSERT INTO "miembro" ("mie_fkorganizacion", "mie_fkusuario", "mie_rol")
SELECT "usr_id", "usr_id", 'DUENO' FROM "user";

UPDATE "gasto" SET "gas_fkorganizacion" = "gas_fkusuario";
UPDATE "insumo" SET "ins_fkorganizacion" = "ins_fkusuario";
UPDATE "lote" SET "lot_fkorganizacion" = "lot_fkusuario";
UPDATE "notificacion" SET "not_fkorganizacion" = "not_fkusuario";
UPDATE "plan_sanitario" SET "pln_fkorganizacion" = "pln_fkusuario";
UPDATE "propietario" SET "prop_fkorganizacion" = "prop_fkusuario";
UPDATE "racion_alimentacion" SET "rac_fkorganizacion" = "rac_fkusuario";
UPDATE "terreno" SET "terr_fkorganizacion" = "terr_fkusuario";
UPDATE "transaccion" SET "trn_fkorganizacion" = "trn_fkusuario";
UPDATE "veterinario" SET "vet_fkorganizacion" = "vet_fkusuario";
-- El ganado no tiene dueño propio: siempre fue del dueño del terreno
UPDATE "ganado" g SET "gan_fkorganizacion" = t."terr_fkorganizacion" FROM "terreno" t WHERE t."terr_id" = g."gan_fkterreno";

-- Los avisos pendientes de enviar ahora se dirigen al rancho
UPDATE "evento_outbox"
SET "out_payload" = "out_payload" || jsonb_build_object('organizacionId', "out_payload"->'usuarioId')
WHERE "out_procesado_at" IS NULL AND "out_payload" ? 'usuarioId';

-- `audit_log` histórico se queda sin rancho: solo lo ve el ADMIN de la plataforma.

-- 4. Ya sin huecos, las columnas pasan a obligatorias (falla y revierte si quedara alguna fila sin rancho)
ALTER TABLE "ganado" ALTER COLUMN "gan_fkorganizacion" SET NOT NULL;
ALTER TABLE "gasto" ALTER COLUMN "gas_fkorganizacion" SET NOT NULL;
ALTER TABLE "insumo" ALTER COLUMN "ins_fkorganizacion" SET NOT NULL;
ALTER TABLE "lote" ALTER COLUMN "lot_fkorganizacion" SET NOT NULL;
ALTER TABLE "notificacion" ALTER COLUMN "not_fkorganizacion" SET NOT NULL;
ALTER TABLE "plan_sanitario" ALTER COLUMN "pln_fkorganizacion" SET NOT NULL;
ALTER TABLE "propietario" ALTER COLUMN "prop_fkorganizacion" SET NOT NULL;
ALTER TABLE "racion_alimentacion" ALTER COLUMN "rac_fkorganizacion" SET NOT NULL;
ALTER TABLE "terreno" ALTER COLUMN "terr_fkorganizacion" SET NOT NULL;
ALTER TABLE "transaccion" ALTER COLUMN "trn_fkorganizacion" SET NOT NULL;
ALTER TABLE "veterinario" ALTER COLUMN "vet_fkorganizacion" SET NOT NULL;

-- 5. Índices por rancho en lugar de por usuario
DROP INDEX "gasto_gas_fkusuario_gas_fecha_idx";
DROP INDEX "insumo_ins_fkusuario_idx";
DROP INDEX "lote_lot_fkusuario_idx";
DROP INDEX "notificacion_not_fkusuario_not_leida_at_idx";
DROP INDEX "plan_sanitario_pln_fkusuario_idx";
DROP INDEX "propietario_prop_fkusuario_idx";
DROP INDEX "racion_alimentacion_rac_fkusuario_idx";
DROP INDEX "terreno_terr_fkusuario_idx";
DROP INDEX "transaccion_trn_fkusuario_trn_fecha_idx";
DROP INDEX "veterinario_vet_fkusuario_idx";
DROP INDEX "insumo_activos_usuario_tipo_idx";
DROP INDEX "terreno_activos_usuario_idx";
DROP INDEX "propietario_activos_usuario_idx";
DROP INDEX "veterinario_activos_usuario_idx";
DROP INDEX "plan_sanitario_activos_usuario_idx";
DROP INDEX "transaccion_activos_usuario_fecha_idx";
DROP INDEX "gasto_activos_usuario_fecha_idx";
DROP INDEX "lote_activos_usuario_idx";
DROP INDEX "racion_activos_usuario_idx";

CREATE INDEX "miembro_mie_fkusuario_idx" ON "miembro"("mie_fkusuario");
CREATE UNIQUE INDEX "invitacion_inv_token_hash_key" ON "invitacion"("inv_token_hash");
CREATE INDEX "invitacion_inv_fkorganizacion_inv_email_idx" ON "invitacion"("inv_fkorganizacion", "inv_email");
CREATE INDEX "audit_log_aud_fkorganizacion_aud_fecha_idx" ON "audit_log"("aud_fkorganizacion", "aud_fecha");
CREATE INDEX "ganado_gan_fkorganizacion_idx" ON "ganado"("gan_fkorganizacion");
CREATE INDEX "gasto_gas_fkorganizacion_gas_fecha_idx" ON "gasto"("gas_fkorganizacion", "gas_fecha");
CREATE INDEX "insumo_ins_fkorganizacion_idx" ON "insumo"("ins_fkorganizacion");
CREATE INDEX "lote_lot_fkorganizacion_idx" ON "lote"("lot_fkorganizacion");
CREATE INDEX "notificacion_not_fkusuario_not_fkorganizacion_not_leida_at_idx" ON "notificacion"("not_fkusuario", "not_fkorganizacion", "not_leida_at");
CREATE INDEX "plan_sanitario_pln_fkorganizacion_idx" ON "plan_sanitario"("pln_fkorganizacion");
CREATE INDEX "propietario_prop_fkorganizacion_idx" ON "propietario"("prop_fkorganizacion");
CREATE INDEX "racion_alimentacion_rac_fkorganizacion_idx" ON "racion_alimentacion"("rac_fkorganizacion");
CREATE INDEX "terreno_terr_fkorganizacion_idx" ON "terreno"("terr_fkorganizacion");
CREATE INDEX "transaccion_trn_fkorganizacion_trn_fecha_idx" ON "transaccion"("trn_fkorganizacion", "trn_fecha");
CREATE INDEX "veterinario_vet_fkorganizacion_idx" ON "veterinario"("vet_fkorganizacion");

-- Parciales (Prisma no los modela; `migrate diff` los ignora)
CREATE INDEX "insumo_activos_organizacion_tipo_idx" ON "insumo"("ins_fkorganizacion", "ins_tipo") WHERE "deleted_at" IS NULL;
CREATE INDEX "terreno_activos_organizacion_idx" ON "terreno"("terr_fkorganizacion") WHERE "deleted_at" IS NULL;
CREATE INDEX "propietario_activos_organizacion_idx" ON "propietario"("prop_fkorganizacion") WHERE "deleted_at" IS NULL;
CREATE INDEX "veterinario_activos_organizacion_idx" ON "veterinario"("vet_fkorganizacion") WHERE "deleted_at" IS NULL;
CREATE INDEX "plan_sanitario_activos_organizacion_idx" ON "plan_sanitario"("pln_fkorganizacion", "pln_activo") WHERE "deleted_at" IS NULL;
CREATE INDEX "transaccion_activos_organizacion_fecha_idx" ON "transaccion"("trn_fkorganizacion", "trn_fecha") WHERE "deleted_at" IS NULL;
CREATE INDEX "gasto_activos_organizacion_fecha_idx" ON "gasto"("gas_fkorganizacion", "gas_fecha") WHERE "deleted_at" IS NULL;
CREATE INDEX "lote_activos_organizacion_idx" ON "lote"("lot_fkorganizacion", "lot_activo") WHERE "deleted_at" IS NULL;
CREATE INDEX "racion_activos_organizacion_idx" ON "racion_alimentacion"("rac_fkorganizacion", "rac_activo") WHERE "deleted_at" IS NULL;

-- El arete y la cédula son únicos dentro del rancho, no en todo el sistema
DROP INDEX "ganado_gan_identificador_activo_key";
DROP INDEX "veterinario_vet_cedula_activo_key";
CREATE UNIQUE INDEX "ganado_organizacion_identificador_activo_key" ON "ganado"("gan_fkorganizacion", "gan_identificador") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "veterinario_organizacion_cedula_activo_key" ON "veterinario"("vet_fkorganizacion", "vet_cedula") WHERE "deleted_at" IS NULL;

-- 6. Claves foráneas. Las de usuario pasan de CASCADE a RESTRICT: los datos son del rancho y borrar
--    una cuenta no puede llevárselos.
ALTER TABLE "gasto" DROP CONSTRAINT "gasto_gas_fkusuario_fkey";
ALTER TABLE "insumo" DROP CONSTRAINT "insumo_ins_fkusuario_fkey";
ALTER TABLE "lote" DROP CONSTRAINT "lote_lot_fkusuario_fkey";
ALTER TABLE "movimiento_insumo" DROP CONSTRAINT "movimiento_insumo_mov_fkusuario_fkey";
ALTER TABLE "plan_sanitario" DROP CONSTRAINT "plan_sanitario_pln_fkusuario_fkey";
ALTER TABLE "propietario" DROP CONSTRAINT "propietario_prop_fkusuario_fkey";
ALTER TABLE "racion_alimentacion" DROP CONSTRAINT "racion_alimentacion_rac_fkusuario_fkey";
ALTER TABLE "suministro_racion" DROP CONSTRAINT "suministro_racion_sum_fkusuario_fkey";
ALTER TABLE "terreno" DROP CONSTRAINT "terreno_terr_fkusuario_fkey";
ALTER TABLE "transaccion" DROP CONSTRAINT "transaccion_trn_fkusuario_fkey";
ALTER TABLE "veterinario" DROP CONSTRAINT "veterinario_vet_fkusuario_fkey";

ALTER TABLE "miembro" ADD CONSTRAINT "miembro_mie_fkorganizacion_fkey" FOREIGN KEY ("mie_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "miembro" ADD CONSTRAINT "miembro_mie_fkusuario_fkey" FOREIGN KEY ("mie_fkusuario") REFERENCES "user"("usr_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_inv_fkorganizacion_fkey" FOREIGN KEY ("inv_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_inv_fkusuario_fkey" FOREIGN KEY ("inv_fkusuario") REFERENCES "user"("usr_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "propietario" ADD CONSTRAINT "propietario_prop_fkusuario_fkey" FOREIGN KEY ("prop_fkusuario") REFERENCES "user"("usr_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "propietario" ADD CONSTRAINT "propietario_prop_fkorganizacion_fkey" FOREIGN KEY ("prop_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "terreno" ADD CONSTRAINT "terreno_terr_fkusuario_fkey" FOREIGN KEY ("terr_fkusuario") REFERENCES "user"("usr_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "terreno" ADD CONSTRAINT "terreno_terr_fkorganizacion_fkey" FOREIGN KEY ("terr_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ganado" ADD CONSTRAINT "ganado_gan_fkorganizacion_fkey" FOREIGN KEY ("gan_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "insumo" ADD CONSTRAINT "insumo_ins_fkusuario_fkey" FOREIGN KEY ("ins_fkusuario") REFERENCES "user"("usr_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "insumo" ADD CONSTRAINT "insumo_ins_fkorganizacion_fkey" FOREIGN KEY ("ins_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "veterinario" ADD CONSTRAINT "veterinario_vet_fkusuario_fkey" FOREIGN KEY ("vet_fkusuario") REFERENCES "user"("usr_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "veterinario" ADD CONSTRAINT "veterinario_vet_fkorganizacion_fkey" FOREIGN KEY ("vet_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "plan_sanitario" ADD CONSTRAINT "plan_sanitario_pln_fkusuario_fkey" FOREIGN KEY ("pln_fkusuario") REFERENCES "user"("usr_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "plan_sanitario" ADD CONSTRAINT "plan_sanitario_pln_fkorganizacion_fkey" FOREIGN KEY ("pln_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "notificacion" ADD CONSTRAINT "notificacion_not_fkorganizacion_fkey" FOREIGN KEY ("not_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transaccion" ADD CONSTRAINT "transaccion_trn_fkusuario_fkey" FOREIGN KEY ("trn_fkusuario") REFERENCES "user"("usr_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transaccion" ADD CONSTRAINT "transaccion_trn_fkorganizacion_fkey" FOREIGN KEY ("trn_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "gasto" ADD CONSTRAINT "gasto_gas_fkusuario_fkey" FOREIGN KEY ("gas_fkusuario") REFERENCES "user"("usr_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "gasto" ADD CONSTRAINT "gasto_gas_fkorganizacion_fkey" FOREIGN KEY ("gas_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "movimiento_insumo" ADD CONSTRAINT "movimiento_insumo_mov_fkusuario_fkey" FOREIGN KEY ("mov_fkusuario") REFERENCES "user"("usr_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lote" ADD CONSTRAINT "lote_lot_fkusuario_fkey" FOREIGN KEY ("lot_fkusuario") REFERENCES "user"("usr_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lote" ADD CONSTRAINT "lote_lot_fkorganizacion_fkey" FOREIGN KEY ("lot_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "racion_alimentacion" ADD CONSTRAINT "racion_alimentacion_rac_fkusuario_fkey" FOREIGN KEY ("rac_fkusuario") REFERENCES "user"("usr_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "racion_alimentacion" ADD CONSTRAINT "racion_alimentacion_rac_fkorganizacion_fkey" FOREIGN KEY ("rac_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "suministro_racion" ADD CONSTRAINT "suministro_racion_sum_fkusuario_fkey" FOREIGN KEY ("sum_fkusuario") REFERENCES "user"("usr_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_aud_fkorganizacion_fkey" FOREIGN KEY ("aud_fkorganizacion") REFERENCES "organizacion"("org_id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
