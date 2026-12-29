import "dotenv/config";
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const tokens = await prisma.refreshToken.findMany();
  console.log(JSON.stringify(tokens, null, 2));
  await prisma.$disconnect();
}

main().catch(console.error);