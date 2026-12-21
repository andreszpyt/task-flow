// @ts-ignore
import { FastifyInstance } from "fastify";
import { authenticate } from "../../middlewares/auth";
import { AuthController } from "./auth.controller";
import { AuthRepository } from "./auth.repository";
import { AuthService } from "./auth.service";

export async function authRoutes(app: FastifyInstance) {
    const repository = new AuthRepository();
    const service = new AuthService(repository);
    const controller = new AuthController(service);

    app.post('/register', controller.register);
    app.post('/login', controller.login);
    app.get('/me', { preHandler: [ authenticate ]}, controller.me);
}