import pg from 'pg';
import { config } from './env.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : false,
});

/**
 * Executes a parameterized query against the shared connection pool.
 * @param {string} text
 * @param {unknown[]} [params]
 */
export function query(text, params = []) {
  return pool.query(text, params);
}

/**
 * Runs a unit of work inside an ACID PostgreSQL transaction.
 * Automatically commits on success or rolls back on error.
 * @template T
 * @param {(client: import('pg').PoolClient) => Promise<T>} callback
 * @param {import('pg').Pool} [poolOverride]
 * @returns {Promise<T>}
 */
export async function withTransaction(callback, poolOverride = pool) {
  const client = await poolOverride.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Verifies database connectivity with a lightweight query.
 */
export async function checkHealth() {
  const start = Date.now();
  await pool.query('SELECT 1');
  return { ok: true, latencyMs: Date.now() - start };
}

/**
 * Gracefully drains all pooled database connections.
 */
export async function closePool() {
  await pool.end();
}
