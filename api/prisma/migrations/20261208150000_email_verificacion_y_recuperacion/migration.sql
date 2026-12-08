-- Verificación de correo (los usuarios existentes quedan verificados)
ALTER TABLE "user" ADD COLUMN "usr_email_verificado" BOOLEAN NOT NULL DEFAULT true;

-- CreateEnum
CREATE TYPE "TipoTokenEmail" AS ENUM ('VERIFICACION', 'RECUPERACION');

-- CreateTable
CREATE TABLE "token_email" (
    "tke_id" SERIAL NOT NULL,
    "tke_token_hash" VARCHAR(64) NOT NULL,
    "tke_tipo" "TipoTokenEmail" NOT NULL,
    "tke_fkuser" INTEGER NOT NULL,
    "tke_expira_en" TIMESTAMP(3) NOT NULL,
    "tke_usado_en" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "token_email_pkey" PRIMARY KEY ("tke_id")
);

CREATE UNIQUE INDEX "token_email_tke_token_hash_key" ON "token_email"("tke_token_hash");
CREATE INDEX "token_email_tke_fkuser_tke_tipo_idx" ON "token_email"("tke_fkuser", "tke_tipo");

ALTER TABLE "token_email" ADD CONSTRAINT "token_email_tke_fkuser_fkey" FOREIGN KEY ("tke_fkuser") REFERENCES "user"("usr_id") ON DELETE CASCADE ON UPDATE CASCADE;
