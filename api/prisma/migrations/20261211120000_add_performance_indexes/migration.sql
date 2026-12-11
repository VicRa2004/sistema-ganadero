-- CreateIndex
CREATE INDEX "token_email_tke_expira_en_idx" ON "token_email"("tke_expira_en");

-- CreateIndex
CREATE INDEX "historial_traslado_tra_fkterreno_origen_idx" ON "historial_traslado"("tra_fkterreno_origen");

-- CreateIndex
CREATE INDEX "historial_traslado_tra_fkterreno_destino_idx" ON "historial_traslado"("tra_fkterreno_destino");

-- CreateIndex
CREATE INDEX "insumo_ins_fecha_caducidad_idx" ON "insumo"("ins_fecha_caducidad");

-- CreateIndex
CREATE INDEX "aplicacion_sanitaria_aps_fkganado_idx" ON "aplicacion_sanitaria"("aps_fkganado");

-- CreateIndex
CREATE INDEX "evento_reproductivo_evr_fecha_idx" ON "evento_reproductivo"("evr_fecha");

-- CreateIndex
CREATE INDEX "movimiento_insumo_mov_fkusuario_mov_tipo_mov_fecha_idx" ON "movimiento_insumo"("mov_fkusuario", "mov_tipo", "mov_fecha");
