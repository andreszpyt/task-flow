// @ts-ignore
import { FastifyRequest } from "fastify";
import { AppError } from "../errors/app-error";

export async function authenticate(request: FastifyRequest): Promise<void> {
    try {
        await request.jwtVerify();
    } catch {
        throw new AppError('Invalid Token', 401)
    }
}