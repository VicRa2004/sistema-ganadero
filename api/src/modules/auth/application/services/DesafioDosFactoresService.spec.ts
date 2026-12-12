import { describe, expect, it } from "bun:test";
import { Hono } from "hono";
import { AuthMiddleware } from "../../infrastructure/http/middlewares/authMiddleware";
import { JwtService } from "../../infrastructure/service/JwtService";
import { DesafioDosFactoresService } from "./DesafioDosFactoresService";

const jwt = new JwtService();
const desafio = new DesafioDosFactoresService(jwt);

describe("DesafioDosFactoresService", () => {
	it("devuelve el userId solo con el propósito correcto", () => {
		const token = desafio.emitir(7, "verificar");
		expect(desafio.leer(token, "verificar")).toBe(7);
		expect(() => desafio.leer(token, "configurar")).toThrow();
		expect(() => desafio.leer("basura", "verificar")).toThrow();
	});

	it("no acepta un access token como desafío", () => {
		const access = jwt.generateToken({ id: 7, role: "ADMIN" });
		expect(() => desafio.leer(access, "verificar")).toThrow();
	});

	it("authMiddleware rechaza el desafío como access token", async () => {
		const app = new Hono();
		app.get("/", new AuthMiddleware(jwt).handle, (c) => c.text("ok"));
		const res = await app.request("/", {
			headers: { Authorization: `Bearer ${desafio.emitir(7, "verificar")}` },
		});
		expect(res.status).toBe(401);
	});
});
