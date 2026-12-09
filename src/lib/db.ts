import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '../generated/prisma/client';

const globalDatabase = globalThis as typeof globalThis & { skilloraPrisma?: PrismaClient };

export function getDatabase(): PrismaClient {
  if (!globalDatabase.skilloraPrisma) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is required');
    globalDatabase.skilloraPrisma = new PrismaClient({
      adapter: new PrismaNeon({ connectionString }),
    });
  }
  return globalDatabase.skilloraPrisma;
}
