import pg from 'pg';

export interface PoolOptions {
  max?: number;
}

/** Connection pool with the contract's timeouts: 5s statements, 5s to connect. */
export function createPool(databaseUrl: string, options: PoolOptions = {}): pg.Pool {
  return new pg.Pool({
    connectionString: databaseUrl,
    max: options.max ?? 10,
    statement_timeout: 5_000,
    query_timeout: 6_000,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    application_name: '{{APP_NAME}}',
  });
}

/** Readiness: the database answers within `timeoutMs`. */
export async function ping(pool: pg.Pool, timeoutMs = 2_000): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`database ping timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });
  try {
    await Promise.race([pool.query('SELECT 1'), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
