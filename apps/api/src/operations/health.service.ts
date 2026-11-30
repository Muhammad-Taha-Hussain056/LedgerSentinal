import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';

import { DATABASE_HEALTH } from '../database/database-health.port';
import type { DatabaseHealthPort } from '../database/database-health.port';

@Injectable()
export class HealthService {
  constructor(@Inject(DATABASE_HEALTH) private readonly database: DatabaseHealthPort) {}

  async readiness(): Promise<{ status: 'ok' }> {
    try { await this.database.checkHealth(); }
    catch { throw new ServiceUnavailableException(); }
    return { status: 'ok' };
  }
}
