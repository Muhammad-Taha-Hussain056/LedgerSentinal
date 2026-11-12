import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { requireTestDatabaseUrl } from '../src/database/database-configuration';
import { DatabaseModule } from '../src/database/database.module';
import { DATABASE, DatabaseProvider } from '../src/database/database.provider';

/** Read-only harness: never provisions, migrates, truncates, or resets a target. */
export async function createDatabaseHarness(value: unknown) {
  const url = requireTestDatabaseUrl(value);
  const module = await Test.createTestingModule({ imports: [DatabaseModule] })
    .overrideProvider(ConfigService)
    .useValue(new ConfigService({
      DATABASE_URL: url, DATABASE_POOL_MAX: '2',
      DATABASE_CONNECT_TIMEOUT_MS: '3000', DATABASE_IDLE_TIMEOUT_MS: '1000',
    }))
    .compile();
  try {
    await module.init();
    return {
      database: module.get<DatabaseProvider>(DATABASE),
      close: () => module.close(),
    };
  } catch (error) {
    await module.close();
    throw error;
  }
}
