import fs from 'node:fs';
import pg from 'pg';

pg.types.setTypeParser(20, Number);
pg.types.setTypeParser(1082, (d) => d);

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 8000, query_timeout: 15000, idleTimeoutMillis: 10000 });

export const query = (text, params) => pool.query(text, params).then((r) => r.rows);
export const one = async (text, params) => (await query(text, params))[0];

export async function migrate() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(7101)');
    await client.query(fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export async function cleanup() {
  const run = async (sql) => (await pool.query(sql)).rowCount;
  return {
    resets: await run('DELETE FROM password_resets WHERE expires_at < now()'),
    emailTokens: await run('DELETE FROM email_tokens WHERE expires_at < now()'),
    rateLimits: await run("DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'"),
    notifications: await run("DELETE FROM notifications WHERE sent_at < now() - interval '400 days'"),
    images: await run(`DELETE FROM images WHERE created_at < now() - interval '2 days'
      AND NOT EXISTS (SELECT 1 FROM items WHERE image = '/api/images/' || images.id::text)`),
  };
}

export function updates(body, columns, start = 1) {
  const keys = Object.keys(columns).filter((k) => body[k] !== undefined);
  return {
    sql: keys.map((k, i) => `${columns[k]} = $${start + i}`).join(', '),
    values: keys.map((k) => (body[k] === '' ? null : body[k])),
  };
}
