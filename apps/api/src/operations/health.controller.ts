import { Controller, Get } from '@nestjs/common';

import { ApiRoute } from '../decorators/api-route.decorator';
import { Public } from '../decorators/public.decorator';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @Public()
  @ApiRoute({ summary: 'Check service readiness', data: { type: 'object', required: ['status'],
    properties: { status: { type: 'string', enum: ['ok'] } } }, errors: [500, 503] })
  readiness(): Promise<{ status: 'ok' }> { return this.health.readiness(); }
}
