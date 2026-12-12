-- 2FA TOTP (secreto cifrado y códigos de recuperación hasheados) y datos de sesiones activas
-- AlterTable
ALTER TABLE "refresh_token" ADD COLUMN     "rft_iniciada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "rft_ip" VARCHAR(64),
ADD COLUMN     "rft_user_agent" VARCHAR(255);

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "usr_totp_activado" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "usr_totp_secreto" VARCHAR(255),
ADD COLUMN     "usr_totp_ultimo_paso" INTEGER;

-- CreateTable
CREATE TABLE "codigo_recuperacion" (
    "cdr_id" SERIAL NOT NULL,
    "cdr_fkuser" INTEGER NOT NULL,
    "cdr_codigo_hash" VARCHAR(64) NOT NULL,
    "cdr_usado_en" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "codigo_recuperacion_pkey" PRIMARY KEY ("cdr_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "codigo_recuperacion_cdr_fkuser_cdr_codigo_hash_key" ON "codigo_recuperacion"("cdr_fkuser", "cdr_codigo_hash");

-- AddForeignKey
ALTER TABLE "codigo_recuperacion" ADD CONSTRAINT "codigo_recuperacion_cdr_fkuser_fkey" FOREIGN KEY ("cdr_fkuser") REFERENCES "user"("usr_id") ON DELETE CASCADE ON UPDATE CASCADE;

