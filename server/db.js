// Legacy CommonJS entry point, kept for older modules. The active API imports
// server/pg.mjs and both connect to the dedicated PostgreSQL gdserver database.
const fs = require('node:fs');
const path = require('node:path');
const envPath = path.resolve(__dirname, '../.env.postgres');
try {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
  }
} catch {}
const {Pool} = require('pg');
const pool = new Pool({
  host: process.env.PGHOST || '127.0.0.1',
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'gdserver',
  user: process.env.PGUSER || 'gdbus_app',
  password: process.env.PGPASSWORD,
  connectionTimeoutMillis: 5000,
});
pool.on('error', error => console.error('PostgreSQL pool error:', error));
module.exports = {pool};
