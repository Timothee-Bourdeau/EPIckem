import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '../users/users.service.js';
import { JwtService } from '@nestjs/jwt';
import { RegisterDto } from './dto/register.dto.js';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
    constructor(private users: UsersService, private jwt: JwtService) {}

    async register(dto: RegisterDto) {
        const eexists = await this.users.findByEmail(dto.email);
        if (eexists)
            throw new ConflictException('Email already exists.');
        const uexists = await this.users.findByUsername(dto.username);
        if (uexists)
            throw new ConflictException('Username already exists.');
        const hash = await bcrypt.hash(dto.password, 10);
        const user = await this.users.create(dto.email, dto.username, hash);
        return this.accessToken(user.id, user.email);
    }

    async login(dto: LoginDto) {
        const user = await this.users.findByEmail(dto.email);
        if (!user)
            throw new UnauthorizedException('Invalid credentials.');
        const pass = await bcrypt.compare(dto.password, user.passwordHash);
        if (!pass)
            throw new UnauthorizedException('Invalid credentials.');
        return this.accessToken(user.id, user.email);
    }

    private async accessToken(userId: string, email: string) {
        const token = await this.jwt.signAsync({ sub: userId, email});
        return { token };
    }
}
