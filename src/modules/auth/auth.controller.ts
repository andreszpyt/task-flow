// @ts-ignore
import { FastifyReply, FastifyRequest } from "fastify";
import { loginSchema, registerSchema } from "./auth.schema";
import { AuthService } from "./auth.service";

export class AuthController {
    constructor(private readonly authService: AuthService) {}

    register = async (request: FastifyRequest, reply: FastifyReply) => {
        const data = registerSchema.parse(request.body);
        const user = await this.authService.register(data);
        const token = await reply.jwtSign({ sub: user.id, email: user.email});

        return reply.status(201).send({user, token});
    }

    login = async (request: FastifyRequest, reply: FastifyReply) => {
        const data = loginSchema.parse(request.body);
        const user = await this.authService.login(data);
        const token = await reply.jwtSign({ sub: user.id, email: user.email });

        return reply.status(200).send({ user, token });
    };

    me = async (request: FastifyRequest, reply: FastifyReply)=> {
        const user = await this.authService.getMe(request.user.sub);
        return reply.status(200).send({ user });
    };
}