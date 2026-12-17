import { Entity } from "@/core/shared/domain/Entity";
import { EntityId } from "@/core/shared/domain/EntityId";
import { ValidationError } from "@/core/shared/domain/error/ValidationError";

export type SexoGanado = "MACHO" | "HEMBRA";

export class Ganado extends Entity {
	private identificador: string;
	private peso: number;
	private fechaNacimiento: Date;
	private sexo: SexoGanado;
	private imagenGanado: string | null;
	private razaId: number;
	private terrenoId: number;
	private organizacionId: number;
	private propietarioId: number;
	private padreId: number | null;
	private madreId: number | null;
	private fechaBaja: Date | null;
	private motivoBajaId: number | null;
	private procedencia: string | null;

	private constructor(
		id: EntityId,
		identificador: string,
		peso: number,
		fechaNacimiento: Date,
		sexo: SexoGanado,
		imagenGanado: string | null,
		razaId: number,
		terrenoId: number,
		organizacionId: number,
		propietarioId: number,
		padreId: number | null,
		madreId: number | null,
		fechaBaja: Date | null,
		motivoBajaId: number | null,
		procedencia: string | null = null,
	) {
		super(id);
		this.identificador = identificador;
		this.peso = peso;
		this.fechaNacimiento = fechaNacimiento;
		this.sexo = sexo;
		this.imagenGanado = imagenGanado;
		this.razaId = razaId;
		this.terrenoId = terrenoId;
		this.organizacionId = organizacionId;
		this.propietarioId = propietarioId;
		this.padreId = padreId;
		this.madreId = madreId;
		this.fechaBaja = fechaBaja;
		this.motivoBajaId = motivoBajaId;
		this.procedencia = procedencia;
	}

	public static create(
		identificador: string,
		peso: number,
		fechaNacimiento: Date,
		sexo: SexoGanado,
		imagenGanado: string | null,
		razaId: number,
		terrenoId: number,
		organizacionId: number,
		propietarioId: number,
		padreId: number | null,
		madreId: number | null,
		procedencia: string | null = null,
	): Ganado {
		if (!identificador || identificador.trim() === "") {
			throw new ValidationError(
				"El identificador del ganado no puede estar vacío",
			);
		}
		if (peso <= 0) {
			throw new ValidationError("El peso inicial debe ser mayor que cero");
		}
		if (
			!(fechaNacimiento instanceof Date) ||
			Number.isNaN(fechaNacimiento.getTime())
		) {
			throw new ValidationError("La fecha de nacimiento no es válida");
		}
		if (fechaNacimiento > new Date()) {
			throw new ValidationError("La fecha de nacimiento no puede ser futura");
		}
		if (sexo !== "MACHO" && sexo !== "HEMBRA") {
			throw new ValidationError("El sexo del ganado debe ser MACHO o HEMBRA");
		}
		if (razaId <= 0) {
			throw new ValidationError("La raza especificada no es válida");
		}
		if (terrenoId <= 0) {
			throw new ValidationError("El terreno especificado no es válido");
		}
		if (propietarioId <= 0) {
			throw new ValidationError("El propietario especificado no es válido");
		}

		return new Ganado(
			new EntityId(),
			identificador,
			peso,
			fechaNacimiento,
			sexo,
			imagenGanado,
			razaId,
			terrenoId,
			organizacionId,
			propietarioId,
			padreId,
			madreId,
			null,
			null,
			procedencia?.trim() ? procedencia.trim() : null,
		);
	}

	public static reconstitute(
		id: number,
		identificador: string,
		peso: number,
		fechaNacimiento: Date,
		sexo: SexoGanado,
		imagenGanado: string | null,
		razaId: number,
		terrenoId: number,
		organizacionId: number,
		propietarioId: number,
		padreId: number | null,
		madreId: number | null,
		fechaBaja: Date | null,
		motivoBajaId: number | null,
		procedencia: string | null = null,
	): Ganado {
		return new Ganado(
			new EntityId(id),
			identificador,
			peso,
			fechaNacimiento,
			sexo,
			imagenGanado,
			razaId,
			terrenoId,
			organizacionId,
			propietarioId,
			padreId,
			madreId,
			fechaBaja,
			motivoBajaId,
			procedencia,
		);
	}

	public getIdentificador(): string {
		return this.identificador;
	}

	public getPeso(): number {
		return this.peso;
	}

	public getFechaNacimiento(): Date {
		return this.fechaNacimiento;
	}

	public getSexo(): SexoGanado {
		return this.sexo;
	}

	public getImagenGanado(): string | null {
		return this.imagenGanado;
	}

	public getRazaId(): number {
		return this.razaId;
	}

	public getTerrenoId(): number {
		return this.terrenoId;
	}

	/** Siempre el del terreno: los traslados solo se permiten dentro del rancho. */
	public getOrganizacionId(): number {
		return this.organizacionId;
	}

	public getPropietarioId(): number {
		return this.propietarioId;
	}

	public getPadreId(): number | null {
		return this.padreId;
	}

	public getMadreId(): number | null {
		return this.madreId;
	}

	public getFechaBaja(): Date | null {
		return this.fechaBaja;
	}

	public getMotivoBajaId(): number | null {
		return this.motivoBajaId;
	}

	public getProcedencia(): string | null {
		return this.procedencia;
	}

	public estaActivo(): boolean {
		return this.fechaBaja === null;
	}

	public esNuevo(): boolean {
		return this.id.isNew();
	}

	public setImagenGanado(ruta: string | null): void {
		this.imagenGanado = ruta;
	}

	public registrarPesaje(nuevoPeso: number): void {
		if (nuevoPeso <= 0) {
			throw new ValidationError("El peso registrado debe ser mayor que cero");
		}
		this.peso = nuevoPeso;
	}

	public cambiarDeTerreno(nuevoTerrenoId: number): void {
		if (nuevoTerrenoId <= 0) {
			throw new ValidationError("El terreno destino no es válido");
		}
		this.terrenoId = nuevoTerrenoId;
	}

	public darDeBaja(fecha: Date, motivoBajaId: number): void {
		if (!this.estaActivo()) {
			throw new ValidationError("El ganado ya se encuentra dado de baja");
		}
		if (!(fecha instanceof Date) || Number.isNaN(fecha.getTime())) {
			throw new ValidationError("La fecha de baja no es válida");
		}
		if (motivoBajaId <= 0) {
			throw new ValidationError("El motivo de baja no es válido");
		}
		this.fechaBaja = fecha;
		this.motivoBajaId = motivoBajaId;
	}

	public actualizarInformacionBaja(
		fechaBaja: Date | null,
		motivoBajaId: number | null,
	): void {
		if (motivoBajaId !== null && fechaBaja === null && this.estaActivo()) {
			throw new ValidationError(
				"El motivo de baja solo se puede establecer si el ganado está dado de baja",
			);
		}
		this.fechaBaja = fechaBaja;
		this.motivoBajaId = motivoBajaId;
	}

	public actualizar(
		identificador: string,
		peso: number,
		fechaNacimiento: Date,
		sexo: SexoGanado,
		razaId: number,
		terrenoId: number,
		propietarioId: number,
		padreId: number | null,
		madreId: number | null,
		procedencia?: string | null,
	): void {
		if (!identificador || identificador.trim() === "") {
			throw new ValidationError(
				"El identificador del ganado no puede estar vacío",
			);
		}
		if (peso <= 0) {
			throw new ValidationError("El peso debe ser mayor que cero");
		}
		if (
			!(fechaNacimiento instanceof Date) ||
			Number.isNaN(fechaNacimiento.getTime())
		) {
			throw new ValidationError("La fecha de nacimiento no es válida");
		}
		if (fechaNacimiento > new Date()) {
			throw new ValidationError("La fecha de nacimiento no puede ser futura");
		}
		if (sexo !== "MACHO" && sexo !== "HEMBRA") {
			throw new ValidationError("El sexo del ganado debe ser MACHO o HEMBRA");
		}
		if (razaId <= 0) {
			throw new ValidationError("La raza especificada no es válida");
		}
		if (terrenoId <= 0) {
			throw new ValidationError("El terreno especificado no es válido");
		}
		if (propietarioId <= 0) {
			throw new ValidationError("El propietario especificado no es válido");
		}
		if (padreId && !this.esNuevo() && padreId === this.getId()) {
			throw new ValidationError(
				"Un ganado no puede ser registrado como su propio padre",
			);
		}
		if (madreId && !this.esNuevo() && madreId === this.getId()) {
			throw new ValidationError(
				"Un ganado no puede ser registrado como su propia madre",
			);
		}

		this.identificador = identificador;
		this.peso = peso;
		this.fechaNacimiento = fechaNacimiento;
		this.sexo = sexo;
		this.razaId = razaId;
		this.terrenoId = terrenoId;
		this.propietarioId = propietarioId;
		this.padreId = padreId;
		this.madreId = madreId;
		if (procedencia !== undefined) {
			this.procedencia = procedencia?.trim() ? procedencia.trim() : null;
		}
	}
}
