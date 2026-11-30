import 'reflect-metadata';

import { Body, Controller, Get, Module, Post } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { IsDefined, IsString, Matches, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { healthResponseSchema, problemSchema } from '@project/contracts';

import { AppModule } from '../src/app.module';
import { DATABASE_HEALTH } from '../src/database/database-health.port';
import { Public } from '../src/decorators/public.decorator';
import { AuthZ } from '../src/decorators/auth-z.decorator';
import { configureHttpApplication, MAX_BODY_BYTES } from '../src/main';
import { buildOperatorConfiguration } from './operator-auth-fixture';

class MoneyInput {
  @IsString()
  @Matches(/^\d+\.\d{2}$/)
  amount!: string;
}
class NestedInput {
  @IsDefined()
  @ValidateNested()
  @Type(() => MoneyInput)
  payment!: MoneyInput;
}
@Controller('gateway-probe')
class ProbeController {
  @Post() @Public()
  input(@Body() input: NestedInput) { return input; }
  @Get('protected') @AuthZ('ledger.reverse')
  protected() { return {}; }
  @Get('error') @Public()
  error() { throw new Error('SELECT secret FROM private_table password=hidden'); }
}
@Module({ imports: [AppModule], controllers: [ProbeController] })
class ProbeModule {}

describe('global gateway HTTP contract', () => {
  let app: NestExpressApplication;
  let base: string;
  const probe = jest.fn<Promise<void>, []>();
  const config = buildOperatorConfiguration();
  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [ProbeModule] })
      .overrideProvider(ConfigService).useValue(config)
      .overrideProvider(DATABASE_HEALTH).useValue({ checkHealth: probe }).compile();
    app = module.createNestApplication<NestExpressApplication>({ rawBody: true, logger: false });
    configureHttpApplication(app);
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  });
  afterAll(async () => { await app?.close(); });
  beforeEach(() => { probe.mockResolvedValue(undefined); });
  async function call(path: string, init: RequestInit = {}) {
    return fetch(`${base}/v1/${path}`, { ...init,
      headers: { 'X-Correlation-Id': 'gateway-check', ...init.headers } });
  }
  async function problem(response: Response, status: number, code: string) {
    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toContain('application/problem+json');
    expect(response.headers.get('x-correlation-id')).toBe('gateway-check');
    const body: unknown = await response.json();
    expect(problemSchema.parse(body)).toMatchObject({ status, code, correlationId: 'gateway-check' });
    expect(body).not.toHaveProperty('data');
    return body;
  }
  it('serves public minimal health after a dependency probe', async () => {
    const response = await call('health');
    expect(response.status).toBe(200);
    expect(healthResponseSchema.parse(await response.json())).toEqual({
      data: { status: 'ok' }, meta: { correlationId: 'gateway-check' },
    });
    expect(probe).toHaveBeenCalled();
  });
  it('returns safe 503 without dependency details or query values', async () => {
    probe.mockRejectedValueOnce(new Error('postgresql://secret:password@internal/private'));
    const body = await problem(await call('health?token=sensitive'), 503, 'DEPENDENCY_UNAVAILABLE');
    expect(body).toMatchObject({ instance: '/v1/health' });
    expect(JSON.stringify(body)).not.toMatch(/secret|password|internal|sensitive/);
  });
  it('preserves exact money strings after nested DTO validation', async () => {
    const response = await call('gateway-probe', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ payment: { amount: '0.10' } }) });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ data: { payment: { amount: '0.10' } } });
  });
  it.each([
    { payment: { amount: '0.10', actor: 'secret-value' } },
    { payment: { amount: 0.1 } }, { payment: { amount: '1.005' } },
    { payment: { amount: 'bad-secret-value' } }, { payment: null }, {},
  ])('rejects invalid nested or unknown input without echoing values %#', async (input) => {
    const body = await problem(await call('gateway-probe', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }), 400, 'INVALID_INPUT');
    expect(JSON.stringify(body)).not.toMatch(/secret-value|1\.005/);
  });
  it('maps parser errors without echoing raw body', async () => {
    const body = await problem(await call('gateway-probe', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: '{"secret":invalid' }), 400, 'INVALID_INPUT');
    expect(JSON.stringify(body)).not.toContain('secret');
  });
  it('maps oversized body to 413', async () => {
    await problem(await call('gateway-probe', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ x: 'x'.repeat(MAX_BODY_BYTES) }) }),
    413, 'PAYLOAD_TOO_LARGE');
  });
  it('maps guard failures before interceptors', async () => {
    await problem(await call('gateway-probe/protected'), 401, 'UNAUTHENTICATED');
    const now = Math.floor(Date.now() / 1000);
    const token = app.get(JwtService).sign({ sub: 'demo-operator', capabilities: ['ledger.read'],
      iss: config.get<string>('OPERATOR_JWT_ISSUER'), aud: config.get<string>('OPERATOR_JWT_AUDIENCE'), iat: now, exp: now + 300 },
    { secret: Buffer.from(config.getOrThrow<string>('OPERATOR_JWT_SECRET'), 'base64url'), algorithm: 'HS256' });
    await problem(await call('gateway-probe/protected', { headers: { Authorization: `Bearer ${token}` } }),
      403, 'FORBIDDEN');
  });
  it('sanitizes unexpected failures', async () => {
    const body = await problem(await call('gateway-probe/error'), 500, 'INTERNAL_ERROR');
    expect(JSON.stringify(body)).not.toMatch(/SELECT|private_table|hidden|stack/);
  });
  it('generates actual health operation and problem metadata', () => {
    const document = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('Test').setVersion('1').build());
    const route = document.paths['/v1/health']?.get;
    expect(route?.summary).toBeTruthy();
    expect(route?.responses['200']).toBeDefined();
    expect(route?.responses['503']).toHaveProperty('content.application/problem+json');
    expect(route?.security).toBeUndefined();
  });
});
