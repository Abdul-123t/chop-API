import { spawnSync } from 'node:child_process';

const env = {
  ...process.env,
  PRISMA_SCHEMA_ENGINE_BINARY: process.env.PRISMA_SCHEMA_ENGINE_BINARY ?? 'package.json',
};

const result = spawnSync('prisma', ['generate'], { stdio: 'inherit', env, shell: true });

process.exit(result.status ?? 1);
