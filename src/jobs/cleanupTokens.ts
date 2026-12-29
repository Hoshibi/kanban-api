// src/jobs/cleanupTokens.ts

import { PrismaPg } from "@prisma/adapter-pg";
import cron from "node-cron";
import { PrismaClient } from "../generated/prisma/client.js";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

export function startTokenCleanupJob() {
  // Roda todo dia às 03:00 (horário do servidor)
  cron.schedule("0 3 * * *", async () => {
    try {
      const { count } = await prisma.refreshToken.deleteMany({
        where: {
          OR: [
            { expiresAt: { lt: new Date() } }, // Expirados (7 dias)
            { revokedAt: { not: null } }, // Revogados (logout/rotação)
          ],
        },
      });
      console.log(`[cleanup] ${count} refresh tokens removidos (expirados/revogados)`);
    } catch (error) {
      console.error("[cleanup] Erro ao limpar refresh tokens:", error);
    }
  });

  console.log("[cleanup] Job de limpeza de refresh tokens agendado (diário 03:00)");
}
