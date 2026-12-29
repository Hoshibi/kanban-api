// src/modules/auth/auth.service.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { env, parseExpiryDays } from "../../config/env.ts";
import { logger } from "../../config/logger.ts";
import { PrismaClient } from "../../generated/prisma/client.ts";
import { AppError } from "../../shared/errors/AppError.ts";
import { generateTokens, type JwtPayload, verifyRefreshToken } from "./utils/jwt.ts";
import { hashPassword, verifyPassword } from "./utils/password.ts";
import { hashToken, verifyToken } from "./utils/token.ts";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL não configurada");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const REFRESH_TOKEN_EXPIRY_DAYS = parseExpiryDays(env.JWT_REFRESH_EXPIRES_IN);

export class AuthService {
  async register(data: { name: string; email: string; password: string }) {
    // Validação - se email já existe
    const existing = await prisma.advisor.findUnique({
      where: { email: data.email },
    });

    if (existing) {
      throw AppError.conflict("Email já cadastrado");
    }

    // Hash da senha
    const passwordHash = await hashPassword(data.password);

    // Cria o advisor
    const advisor = await prisma.advisor.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        createdAt: true,
      },
    });

    logger.info({ advisorId: advisor.id }, "Advisor registrado");

    return advisor;
  }

  async login(
    email: string,
    password: string,
    deviceInfo?: { userAgent?: string; ip?: string; deviceName?: string }
  ) {
    const advisor = await prisma.advisor.findUnique({
      where: { email },
    });

    if (!advisor) {
      throw AppError.unauthorized("Credenciais inválidas");
    }

    const valid = await verifyPassword(password, advisor.passwordHash);

    if (!valid) {
      throw AppError.unauthorized("Credenciais inválidas");
    }

    const payload: JwtPayload = {
      sub: advisor.id,
      email: advisor.email,
      role: advisor.role,
    };

    const { accessToken, refreshToken, jti } = generateTokens(payload);
    await this.saveRefreshToken(advisor.id, jti, refreshToken, deviceInfo);

    logger.info({ advisorId: advisor.id }, "Login realizado");

    return {
      accessToken,
      refreshToken,
      user: {
        id: advisor.id,
        name: advisor.name,
        email: advisor.email,
        role: advisor.role,
        avatarUrl: advisor.avatarUrl,
      },
    };
  }

  async refresh(refreshToken: string, deviceInfo?: { userAgent?: string; ip?: string }) {
    // 1. Verifica assinatura e expiração do JWT
    let payload: JwtPayload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw AppError.unauthorized("Refresh token inválido ou expirado");
    }

    const jti = payload.jti;
    if (!jti) {
      throw AppError.unauthorized("Refresh token inválido — sem identificador");
    }

    // 2. Busca o token pelo JTI (identificador determinístico)
    const storedToken = await prisma.refreshToken.findUnique({
      where: { jti },
      include: { advisor: true },
    });

    if (!storedToken) {
      throw AppError.unauthorized("Refresh token não encontrado ou revogado");
    }

    // 3. Verifica se o token bate (bcrypt compare)
    const tokenMatches = await verifyToken(refreshToken, storedToken.tokenHash);
    if (!tokenMatches) {
      throw AppError.unauthorized("Refresh token inválido");
    }

    // 4. Verifica se já foi revogado
    if (storedToken.revokedAt) {
      // Detecta possível roubo: token revogado sendo reutilizado
      if (storedToken.replacedByTokenHash) {
        await prisma.refreshToken.update({
          where: { id: storedToken.id },
          data: { revokedAt: new Date() },
        });
      }
      throw AppError.unauthorized("Refresh token revogado — possível uso indevido detectado");
    }

    // 5. Verifica expiração no banco (camada extra)
    if (storedToken.expiresAt < new Date()) {
      await prisma.refreshToken.update({
        where: { id: storedToken.id },
        data: { revokedAt: new Date() },
      });
      throw AppError.unauthorized("Refresh token expirado");
    }

    // 6. Verifica se o advisor ainda existe e está ativo
    if (!storedToken.advisor) {
      throw AppError.unauthorized("Usuário não encontrado");
    }

    // 7. ROTAÇÃO: Revoga token atual e cria novo par
    const newPayload: JwtPayload = {
      sub: storedToken.advisor.id,
      email: storedToken.advisor.email,
      role: storedToken.advisor.role,
    };

    const { accessToken, refreshToken: newRefreshToken, jti: newJti } = generateTokens(newPayload);

    // Hash do novo refresh token
    const newTokenHash = await hashToken(newRefreshToken);

    // Atualiza token atual: marca como revogado e aponta para o novo
    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: {
        revokedAt: new Date(),
        replacedByTokenHash: newTokenHash,
      },
    });

    // Cria novo refresh token
    await prisma.refreshToken.create({
      data: {
        jti: newJti,
        tokenHash: newTokenHash,
        advisorId: storedToken.advisor.id,
        userAgent: deviceInfo?.userAgent ?? storedToken.userAgent ?? null,
        ip: deviceInfo?.ip ?? storedToken.ip ?? null,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000),
      },
    });

    logger.info({ advisorId: storedToken.advisor.id }, "Tokens renovados (rotação)");

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(refreshToken: string) {
    let payload: JwtPayload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      return; // Token inválido, nada a fazer
    }

    const jti = payload.jti;
    if (jti) {
      await prisma.refreshToken.update({
        where: { jti },
        data: { revokedAt: new Date() },
      });
    }
    logger.info("Logout realizado — refresh token revogado");
  }

  async me(advisorId: number) {
    const advisor = await prisma.advisor.findUnique({
      where: { id: advisorId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        createdAt: true,
      },
    });

    if (!advisor) {
      throw AppError.notFound("Advisor");
    }

    return advisor;
  }

  // Helpers Internos
  private async saveRefreshToken(
    advisorId: number,
    jti: string,
    refreshToken: string,
    deviceInfo?: { userAgent?: string; ip?: string; deviceName?: string }
  ) {
    const tokenHash = await hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    await prisma.refreshToken.create({
      data: {
        jti,
        tokenHash,
        advisorId,
        userAgent: deviceInfo?.userAgent ?? null,
        ip: deviceInfo?.ip ?? null,
        expiresAt,
      },
    });
  }
}

export const authService = new AuthService();
