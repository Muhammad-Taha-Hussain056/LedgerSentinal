import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { DatabaseModule } from '../src/database/database.module';
import {
  DATABASE, DATABASE_RESOURCE_FACTORY, DatabaseProvider, DatabaseUnavailableError,
  type DatabaseResource,
} from '../src/database/database.provider';

describe('database pool ownership', () => {
  async function fixture() {
    let idleError = () => {};
    const probe = jest.fn<Promise<void>, []>().mockResolvedValue(undefined);
    const close = jest.fn<Promise<void>, []>().mockResolvedValue(undefined);
    const resource: DatabaseResource = {
      get orm(): NodePgDatabase { throw new Error('ORM access is outside the health boundary'); },
      probe, close, onIdleError: (listener) => { idleError = listener; },
    };
    const factory = jest.fn(() => resource);
    const module = await Test.createTestingModule({ imports: [DatabaseModule] })
      .overrideProvider(ConfigService)
      .useValue(new ConfigService({
        DATABASE_URL: 'postgresql://unit:unit@localhost:55432/ledgersentinel_test',
        DATABASE_POOL_MAX: '2', DATABASE_CONNECT_TIMEOUT_MS: '3000', DATABASE_IDLE_TIMEOUT_MS: '1000',
      }))
      .overrideProvider(DATABASE_RESOURCE_FACTORY).useValue(factory).compile();
    await module.init();
    return { module, database: module.get<DatabaseProvider>(DATABASE), probe, close, factory, idleError: () => idleError() };
  }

  it('owns one pool and closes once even when lifecycle calls repeat', async () => {
    const f = await fixture();
    await f.database.checkHealth();
    expect(f.probe).toHaveBeenCalledTimes(1);
    expect(f.factory).toHaveBeenCalledTimes(1);
    await Promise.all([f.database.onModuleDestroy(), f.database.onModuleDestroy()]);
    await f.module.close();
    expect(f.close).toHaveBeenCalledTimes(1);
    await expect(f.database.checkHealth()).rejects.toBeInstanceOf(DatabaseUnavailableError);
    expect(f.probe).toHaveBeenCalledTimes(1);
  });

  it('sanitizes driver errors and idle-pool logs', async () => {
    const f = await fixture();
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    try {
      f.probe.mockRejectedValue(new Error('postgresql://private:secret@private/production'));
      await expect(f.database.checkHealth()).rejects.toThrow('Database unavailable');
      f.idleError();
      expect(log).toHaveBeenCalledWith('Database idle connection unavailable');
    } finally { await f.module.close(); }
  });

  it('awaits graceful drain', async () => {
    const f = await fixture();
    let finish: (() => void) | undefined;
    f.close.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
    const closing = f.database.onModuleDestroy();
    expect(f.close).toHaveBeenCalledTimes(1);
    await expect(f.database.checkHealth()).rejects.toBeInstanceOf(DatabaseUnavailableError);
    if (!finish) throw new Error('Close was not called');
    finish();
    await closing;
    await f.module.close();
  });

  it('sanitizes shutdown errors without trying to close a second time', async () => {
    const f = await fixture();
    f.close.mockRejectedValue(new Error('secret driver message'));
    await expect(f.database.onModuleDestroy()).rejects.toThrow('Database unavailable');
    await expect(f.module.close()).rejects.toThrow('Database unavailable');
    expect(f.close).toHaveBeenCalledTimes(1);
  });

  it('rejects missing configuration before constructing a resource', async () => {
    const factory = jest.fn();
    await expect(Test.createTestingModule({ imports: [DatabaseModule] })
      .overrideProvider(ConfigService).useValue(new ConfigService({ DATABASE_URL: null }))
      .overrideProvider(DATABASE_RESOURCE_FACTORY).useValue(factory).compile())
      .rejects.toThrow('Invalid database configuration');
    expect(factory).not.toHaveBeenCalled();
  });
});
