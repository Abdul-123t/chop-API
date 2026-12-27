import { PrismaPg } from '@prisma/adapter-pg';
import { getEnv } from '@/config/env';
import { PrismaClient } from '@/generated/prisma/client';

const globalForPrisma = globalThis as unknown as { chopPrisma?: PrismaClient };

function describeTarget(connectionString: string): string {
  try {
    const url = new URL(connectionString);
    return `${url.hostname}:${url.port || '5432'}${url.pathname} ssl=${url.searchParams.get('sslmode') ?? 'default'}`;
  } catch {
    return 'unparseable DATABASE_URL';
  }
}

export function getDb(): PrismaClient {
  if (!globalForPrisma.chopPrisma) {
    const connectionString = getEnv().DATABASE_URL;
    console.log(`[db] connecting to ${describeTarget(connectionString)}`);
    const adapter = new PrismaPg({ connectionString, connectionTimeoutMillis: 10_000 });
    globalForPrisma.chopPrisma = new PrismaClient({ adapter });
  }
  return globalForPrisma.chopPrisma;
}
