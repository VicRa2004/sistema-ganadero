import { inject, injectable } from "tsyringe";
import type { Actor } from "@/core/shared/domain/Actor";
import type {
	RotacionTerrenoDto,
	RotacionTerrenosQuery,
} from "../queries/RotacionTerrenosQuery";

@injectable()
export class ListarRotacionTerrenosUseCase {
	constructor(
		@inject("RotacionTerrenosQuery")
		private readonly query: RotacionTerrenosQuery,
	) {}

	public run(actor: Actor): Promise<RotacionTerrenoDto[]> {
		return this.query.listar(actor);
	}
}
