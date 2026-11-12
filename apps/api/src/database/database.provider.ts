import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import { databasePoolOptions } from './database-configuration';

export const DATABASE = Symbol('DATABASE');
export const DATABASE_RESOURCE_FACTORY = Symbol('DATABASE_RESOURCE_FACTORY');

/** Infrastructure-only resource; business modules consume semantic repository ports. */
export interface DatabaseResource {
  readonly orm: NodePgDatabase;
  probe(): Promise<void>;
  close(): Promise<void>;
  onIdleError(listener: () => void): void;
}
export type DatabaseResourceFactory = (options: PoolConfig) => DatabaseResource;

export class DatabaseUnavailableError extends Error {
  constructor() {
    super('Database unavailable');
    this.name = 'DatabaseUnavailableError';
  }
}

export const createDatabaseResource: DatabaseResourceFactory = (options) => {
  const pool = new Pool(options);
  return {
    orm: drizzle({ client: pool }),
    async probe() {
      const result = await pool.query<{ value: number }>({
        text: 'SELECT $1::integer AS value', values: [1],
      });
      if (result.rows.length !== 1 || result.rows[0]?.value !== 1) throw new DatabaseUnavailableError();
    },
    close: () => pool.end(),
    onIdleError: (listener) => { pool.on('error', listener); },
  };
};

@Injectable()
export class DatabaseProvider implements OnModuleDestroy {
  private readonly resource: DatabaseResource;
  private closing: Promise<void> | undefined;
  private readonly logger = new Logger(DatabaseProvider.name);

  constructor(config: ConfigService, @Inject(DATABASE_RESOURCE_FACTORY) factory: DatabaseResourceFactory) {
    this.resource = factory(databasePoolOptions(config));
    this.resource.onIdleError(() => { this.logger.error('Database idle connection unavailable'); });
  }

  /** Only persistence adapters may use this ORM handle. */
  get orm(): NodePgDatabase { return this.resource.orm; }

  async checkHealth(): Promise<void> {
    if (this.closing) throw new DatabaseUnavailableError();
    try { await this.resource.probe(); } catch { throw new DatabaseUnavailableError(); }
  }

  onModuleDestroy(): Promise<void> {
    this.closing ??= this.resource.close().catch(() => { throw new DatabaseUnavailableError(); });
    return this.closing;
  }
}
