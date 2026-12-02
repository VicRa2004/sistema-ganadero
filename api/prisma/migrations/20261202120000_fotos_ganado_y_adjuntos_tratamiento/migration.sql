-- CreateTable
CREATE TABLE "foto_ganado" (
    "fot_id" SERIAL NOT NULL,
    "fot_fkganado" INTEGER NOT NULL,
    "fot_ruta" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "foto_ganado_pkey" PRIMARY KEY ("fot_id")
);

-- CreateTable
CREATE TABLE "adjunto_tratamiento" (
    "adj_id" SERIAL NOT NULL,
    "adj_fktratamiento" INTEGER NOT NULL,
    "adj_nombre" VARCHAR(255) NOT NULL,
    "adj_ruta" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "adjunto_tratamiento_pkey" PRIMARY KEY ("adj_id")
);

-- CreateIndex
CREATE INDEX "foto_ganado_fot_fkganado_idx" ON "foto_ganado"("fot_fkganado");

-- CreateIndex
CREATE INDEX "adjunto_tratamiento_adj_fktratamiento_idx" ON "adjunto_tratamiento"("adj_fktratamiento");

-- AddForeignKey
ALTER TABLE "foto_ganado" ADD CONSTRAINT "foto_ganado_fot_fkganado_fkey" FOREIGN KEY ("fot_fkganado") REFERENCES "ganado"("gan_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adjunto_tratamiento" ADD CONSTRAINT "adjunto_tratamiento_adj_fktratamiento_fkey" FOREIGN KEY ("adj_fktratamiento") REFERENCES "tratamiento_medico"("trt_id") ON DELETE CASCADE ON UPDATE CASCADE;
