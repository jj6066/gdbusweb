import {AsyncLocalStorage} from 'node:async_hooks';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import pg from 'pg';

const envFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env.postgres');
try {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
  }
} catch {}

const {Pool} = pg;
pg.types.setTypeParser(20, value => Number(value)); // PostgreSQL bigint counts are JSON numbers in the existing API.
const txContext = new AsyncLocalStorage();
const connection = process.env.DATABASE_URL || {
  host: process.env.PGHOST || '127.0.0.1',
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'gdserver',
  user: process.env.PGUSER || 'gdbus_app',
  password: process.env.PGPASSWORD,
  ssl: process.env.PGSSLMODE === 'require' ? {rejectUnauthorized: false} : undefined,
};
const pool = new Pool({
  ...typeof connection === 'string' ? {connectionString: connection} : connection,
  max: Number(process.env.PGPOOL_MAX || 10),
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
  application_name: 'gdbusweb-api',
});
pool.on('error', error => console.error('PostgreSQL pool error:', error));

function placeholders(sql) {
  let index = 0;
  let quoted = false;
  let result = '';
  for (let i = 0; i < sql.length; i++) {
    const char = sql[i];
    if (char === "'" && sql[i - 1] !== '\\') quoted = !quoted;
    if (char === '?' && !quoted) result += `$${++index}`;
    else result += char;
  }
  return result.replace(/\bIS\s+(\$\d+)/gi, 'IS NOT DISTINCT FROM $1');
}

const identityTables = new Set([
  'login_log', 'op_log', 'notice', 'notice_file', 'depot', 'stop',
  'timetable', 'time_slot', 'route', 'route_stop', 'route_time', 'route_trip', 'faq',
]);

class PgDatabase {
  async query(sql, params = []) {
    const executor = txContext.getStore() || pool;
    return executor.query(placeholders(sql), params);
  }

  prepare(sql) {
    return {
      all: async (...params) => (await this.query(sql, params)).rows,
      get: async (...params) => (await this.query(sql, params)).rows[0],
      run: async (...params) => {
        let statement = sql;
        const insert = /^\s*INSERT\s+INTO\s+([a-z_]+)/i.exec(statement);
        const table = insert?.[1]?.toLowerCase();
        const returnsId = table && identityTables.has(table) && !/\bRETURNING\b/i.test(statement);
        if (returnsId) statement += ' RETURNING id';
        const result = await this.query(statement, params);
        return {
          lastInsertRowid: result.rows[0]?.id,
          changes: result.rowCount,
        };
      },
    };
  }

  async transaction(callback) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const value = await txContext.run(client, callback);
      await client.query('COMMIT');
      return value;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async close() {
    await pool.end();
  }

  async health() {
    await pool.query('SELECT 1');
    return true;
  }
}

export const db = new PgDatabase();
