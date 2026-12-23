import type pg from 'pg';

const PUBLIC_ROLES = ['anon', 'authenticated'];

export async function hardenAccess(client: pg.Client, schema: string): Promise<void> {
  const tables = await client.query<{ name: string }>(
    `SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = $1 AND c.relkind IN ('r', 'p')`,
    [schema]
  );
  for (const { name } of tables.rows) {
    await client.query(`ALTER TABLE "${schema}"."${name}" ENABLE ROW LEVEL SECURITY`);
  }

  const roles = await client.query<{ rolname: string }>(`SELECT rolname FROM pg_roles WHERE rolname = ANY($1)`, [PUBLIC_ROLES]);
  for (const { rolname } of roles.rows) {
    await client.query(`REVOKE ALL ON ALL TABLES IN SCHEMA "${schema}" FROM "${rolname}"`);
    await client.query(`REVOKE ALL ON ALL SEQUENCES IN SCHEMA "${schema}" FROM "${rolname}"`);
    await client.query(`REVOKE ALL ON ALL FUNCTIONS IN SCHEMA "${schema}" FROM "${rolname}"`);
    await client.query(`ALTER DEFAULT PRIVILEGES IN SCHEMA "${schema}" REVOKE ALL ON TABLES FROM "${rolname}"`);
    await client.query(`ALTER DEFAULT PRIVILEGES IN SCHEMA "${schema}" REVOKE ALL ON SEQUENCES FROM "${rolname}"`);
    await client.query(`ALTER DEFAULT PRIVILEGES IN SCHEMA "${schema}" REVOKE ALL ON FUNCTIONS FROM "${rolname}"`);
  }
  console.log(`secured  ${tables.rows.length} tables (row level security on, no public access)`);
}
