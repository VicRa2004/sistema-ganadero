import { describe, expect, it } from "bun:test";
import { assertPuedeAcceder } from "./Actor";

describe("assertPuedeAcceder", () => {
	it("permite los recursos del rancho activo", () => {
		expect(() =>
			assertPuedeAcceder({ id: 1, role: "USER", organizacionId: 7 }, 7, "no"),
		).not.toThrow();
	});

	it("lanza 403 con otro rancho, aunque el id de usuario coincida o sea ADMIN", () => {
		for (const role of ["USER", "ADMIN"]) {
			expect(() =>
				assertPuedeAcceder({ id: 1, role, organizacionId: 7 }, 1, "No puedes"),
			).toThrow("No puedes");
		}
	});
});
