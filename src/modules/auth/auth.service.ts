import bcrypt from "bcryptjs";
import { AppError } from "../../errors/app-error";
import { AuthRepository } from "./auth.repository";
// @ts-ignore
import { LoginInput, RegisterInput } from "./auth.schema";

export class AuthService {
    constructor(private readonly authRepository: AuthRepository) {}

    async register(input: RegisterInput) {
        const existing = await this.authRepository.findByEmailWithPassword(input.email);

        if(existing) {
            throw new AppError('Email already registered', 409);
        }

        const passwordHash = await bcrypt.hash(input.password, 10);

        return this.authRepository.create({
            name: input.name,
            email: input.email,
            passwordHash
        });
    }

    async login(input: LoginInput) {
        const user = await this.authRepository.findByEmailWithPassword(input.email)

        if (!user) {
            throw new AppError('Invalid email or password', 401);
        }

        const passwortMatches = await bcrypt.compare(input.password, user.passwordHash);

        if (!passwortMatches) {
            throw new AppError('Invalid email or password', 401);
        }

        const { passwordHash: _ignored, ...publicUser } = user
        return publicUser;
    }

    async getMe (userId: string) {
        const user = await this.authRepository.findById(userId);

        if (!user) {
            throw new AppError('User not found', 404);
        }

        return user;
    }

}