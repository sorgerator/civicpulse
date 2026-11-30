import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, closePool } from '../src/config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

/**
 * Ensures the migration tracking table exists before running migrations.
 * @param {import('pg').Pool} dbPool
 */
async function ensureMigrationsTable(dbPool) {
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

/**
 * Runs pending up migrations or rolls back the latest migration.
 * @param {'up'|'down'} direction
 * @param {import('pg').Pool} [poolOverride]
 * @returns {Promise<string[]>} Applied or rolled-back migration versions.
 */
export async function runMigrations(direction = 'up', poolOverride = pool) {
  if (direction !== 'up' && direction !== 'down') {
    throw new Error(`Invalid migration direction "${direction}". Use "up" or "down".`);
  }

  await ensureMigrationsTable(poolOverride);
  const files = await fs.readdir(MIGRATIONS_DIR);

  if (direction === 'up') {
    const upFiles = files
      .filter((file) => file.endsWith('.sql') && !file.endsWith('.down.sql'))
      .sort();

    const { rows } = await poolOverride.query('SELECT version FROM schema_migrations');
    const applied = new Set(rows.map((r) => r.version));
    const executed = [];

    for (const file of upFiles) {
      if (applied.has(file)) {
        continue;
      }
      const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
      const client = await poolOverride.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
        await client.query('COMMIT');
        executed.push(file);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    }

    return executed;
  }

  const { rows } = await poolOverride.query(
    'SELECT version FROM schema_migrations ORDER BY applied_at DESC, version DESC LIMIT 1'
  );
  if (rows.length === 0) {
    return [];
  }

  const latest = rows[0].version;
  const downFile = latest.replace(/\.sql$/, '.down.sql');
  const downPath = path.join(MIGRATIONS_DIR, downFile);
  const sql = await fs.readFile(downPath, 'utf8');

  const client = await poolOverride.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('DELETE FROM schema_migrations WHERE version = $1', [latest]);
    await client.query('COMMIT');
    return [latest];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const direction = process.argv[2] || 'up';
  runMigrations(direction)
    .then((changed) => {
      if (changed.length === 0) {
        console.log(`Migrations (${direction}): nothing to apply.`);
      } else {
        console.log(`Migrations (${direction}) complete:`, changed.join(', '));
      }
    })
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}
