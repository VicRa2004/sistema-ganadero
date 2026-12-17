import { Entity } from "@/core/shared/domain/Entity";
import { EntityId } from "@/core/shared/domain/EntityId";
import { ValidationError } from "@/core/shared/domain/error/ValidationError";
import { hectareasDePoligono, type Poligono } from "./Poligono";

export class Terreno extends Entity {
	private nombre: string;
	private ubicacion: string;
	private extensionHectareas: number;
	private capacidadMaxima: number;
	private imagenTerreno: string | null;
	private usuarioId: number;
	private organizacionId: number;
	private poligono: Poligono | null;

	private constructor(
		id: EntityId,
		nombre: string,
		ubicacion: string,
		extensionHectareas: number,
		capacidadMaxima: number,
		imagenTerreno: string | null,
		usuarioId: number,
		organizacionId: number,
		poligono: Poligono | null,
	) {
		super(id);
		this.nombre = nombre;
		this.ubicacion = ubicacion;
		this.extensionHectareas = extensionHectareas;
		this.capacidadMaxima = capacidadMaxima;
		this.imagenTerreno = imagenTerreno;
		this.usuarioId = usuarioId;
		this.organizacionId = organizacionId;
		this.poligono = poligono;
	}

	public static create(
		nombre: string,
		ubicacion: string,
		extensionHectareas: number,
		capacidadMaxima: number,
		imagenTerreno: string | null,
		usuarioId: number,
		organizacionId: number,
		poligono: Poligono | null = null,
	): Terreno {
		if (poligono) extensionHectareas = hectareasDePoligono(poligono);
		if (!nombre || nombre.trim() === "") {
			throw new ValidationError("El nombre del terreno no puede estar vacío");
		}
		if (!ubicacion || ubicacion.trim() === "") {
			throw new ValidationError(
				"La ubicación del terreno no puede estar vacía",
			);
		}
		if (extensionHectareas <= 0) {
			throw new ValidationError(
				"La extensión en hectáreas debe ser mayor que cero",
			);
		}
		if (capacidadMaxima <= 0) {
			throw new ValidationError("La capacidad máxima debe ser mayor que cero");
		}

		return new Terreno(
			new EntityId(),
			nombre,
			ubicacion,
			extensionHectareas,
			capacidadMaxima,
			imagenTerreno,
			usuarioId,
			organizacionId,
			poligono,
		);
	}

	public static reconstitute(
		id: number,
		nombre: string,
		ubicacion: string,
		extensionHectareas: number,
		capacidadMaxima: number,
		imagenTerreno: string | null,
		usuarioId: number,
		organizacionId: number,
		poligono: Poligono | null = null,
	): Terreno {
		return new Terreno(
			new EntityId(id),
			nombre,
			ubicacion,
			extensionHectareas,
			capacidadMaxima,
			imagenTerreno,
			usuarioId,
			organizacionId,
			poligono,
		);
	}

	public getNombre(): string {
		return this.nombre;
	}

	public getUbicacion(): string {
		return this.ubicacion;
	}

	public getExtensionHectareas(): number {
		return this.extensionHectareas;
	}

	public getCapacidadMaxima(): number {
		return this.capacidadMaxima;
	}

	public getImagenTerreno(): string | null {
		return this.imagenTerreno;
	}

	public getUsuarioId(): number {
		return this.usuarioId;
	}

	public getOrganizacionId(): number {
		return this.organizacionId;
	}

	public getPoligono(): Poligono | null {
		return this.poligono;
	}

	public esNuevo(): boolean {
		return this.id.isNew();
	}

	public actualizarInformacionFisica(
		nombre: string,
		ubicacion: string,
		extensionHectareas: number,
		capacidadMaxima: number,
		imagenTerreno: string | null,
		poligono: Poligono | null = this.poligono,
	): void {
		// Con polígono, la extensión se calcula de él y no de lo que envíe el usuario
		if (poligono) extensionHectareas = hectareasDePoligono(poligono);
		if (!nombre || nombre.trim() === "") {
			throw new ValidationError("El nombre del terreno no puede estar vacío");
		}
		if (!ubicacion || ubicacion.trim() === "") {
			throw new ValidationError(
				"La ubicación del terreno no puede estar vacía",
			);
		}
		if (extensionHectareas <= 0) {
			throw new ValidationError(
				"La extensión en hectáreas debe ser mayor que cero",
			);
		}
		if (capacidadMaxima <= 0) {
			throw new ValidationError("La capacidad máxima debe ser mayor que cero");
		}

		this.nombre = nombre;
		this.ubicacion = ubicacion;
		this.extensionHectareas = extensionHectareas;
		this.capacidadMaxima = capacidadMaxima;
		this.imagenTerreno = imagenTerreno;
		this.poligono = poligono;
	}
}
