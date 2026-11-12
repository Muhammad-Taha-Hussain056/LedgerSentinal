import { createDatabaseHarness } from './database-harness';
import { DatabaseUnavailableError } from '../src/database/database.provider';
import { Pool } from 'pg';
import { sql } from 'drizzle-orm';

describe('owned PostgreSQL connection lifecycle', () => {
  it('connects, executes a parameterized probe, and closes its pool', async () => {
    const query = jest.spyOn(Pool.prototype, 'query');
    const end = jest.spyOn(Pool.prototype, 'end');
    const harness = await createDatabaseHarness(process.env.TEST_DATABASE_URL);
    try {
      await expect(harness.database.checkHealth()).resolves.toBeUndefined();
      expect(query).toHaveBeenCalledWith({ text: 'SELECT $1::integer AS value', values: [1] });
    } finally {
      await harness.close();
    }
    await expect(harness.database.checkHealth()).rejects.toBeInstanceOf(DatabaseUnavailableError);
    await harness.close();
    expect(end).toHaveBeenCalledTimes(1);
    await expect(harness.database.orm.execute(sql`SELECT 1`)).rejects.toThrow();
  });

  it('refuses a non-test target before constructing the module', async () => {
    await expect(createDatabaseHarness('postgresql://unused:unused@example.com:5432/production'))
      .rejects.toThrow('Invalid disposable test database configuration');
  });
});
