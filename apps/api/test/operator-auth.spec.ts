import 'reflect-metadata';

import { randomBytes } from 'node:crypto';
import { request as sendRequest } from 'node:http';

import { Controller, Get, Module, Post } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';

import { AppModule } from '../src/app.module';
import { AuthN } from '../src/decorators/auth-n.decorator';
import { AuthZ } from '../src/decorators/auth-z.decorator';
import { CurrentUser } from '../src/decorators/current-user.decorator';
import { Public } from '../src/decorators/public.decorator';
import type { ActorContext } from '../src/interfaces/actor-context.interface';
import { configureHttpApplication } from '../src/main';
import { buildOperatorConfiguration } from './operator-auth-fixture';

@Controller('auth-probe')
class AuthProbeController {
  @Get()
  @AuthN()
  @AuthZ('ledger.read')
  inspect(@CurrentUser() actor: ActorContext) { return actor; }

  @Post('reverse')
  @AuthZ('ledger.reverse')
  reverse(@CurrentUser() actor: ActorContext) { return { actorId: actor.actorId }; }

  @Get('public')
  @Public()
  publicRoute() { return { public: true }; }
}

@Public()
@Controller('public-class-probe')
class PublicClassProbeController {
  @Get('protected')
  @AuthN()
  protectedRoute(@CurrentUser() actor: ActorContext) { return { actorId: actor.actorId }; }
}

@Module({ imports: [AppModule], controllers: [AuthProbeController, PublicClassProbeController] })
class AuthProbeModule {}

describe('operator JWT authentication and ordered global authorization (HTTP)', () => {
  let app: NestExpressApplication;
  let url: string;
  let jwt: JwtService;
  const config = buildOperatorConfiguration();
  const key = Buffer.from(config.getOrThrow<string>('OPERATOR_JWT_SECRET'), 'base64url');

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AuthProbeModule] })
      .overrideProvider(ConfigService).useValue(config).compile();
    jwt = module.get(JwtService);
    app = module.createNestApplication<NestExpressApplication>({ rawBody: true, logger: false });
    configureHttpApplication(app);
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });
  afterAll(async () => { await app?.close(); });

  function token(overrides: Record<string, unknown> = {}, algorithm: 'HS256' | 'HS384' = 'HS256') {
    const now = Math.floor(Date.now() / 1000);
    const payload = { sub: 'demo-operator', iss: 'urn:ledgersentinel:test', aud: 'urn:ledgersentinel:api',
      iat: now, exp: now + 300, capabilities: ['ledger.read'], ...overrides };
    return jwt.sign(payload, { secret: key, algorithm });
  }

  async function call(auth?: string, path = '/v1/auth-probe', init: RequestInit = {}) {
    const response = await fetch(`${url}${path}`, {
      ...init, headers: { ...(auth === undefined ? {} : { Authorization: auth }),
        'X-Correlation-Id': 'auth-test', ...init.headers },
    });
    const body: unknown = await response.json();
    return { status: response.status, headers: response.headers, body };
  }

  it('verifies a signed token and attaches only the fixed immutable actor projection', async () => {
    const result = await call(`Bearer ${token()}`);
    expect(result.status).toBe(200);
    expect(result.body).toEqual({ data: { actorId: 'demo-operator', actorKind: 'operator',
      capabilities: ['ledger.read'] }, meta: { correlationId: 'auth-test' } });
    expect(JSON.stringify(result.body)).not.toContain('urn:ledgersentinel');
  });

  it.each([undefined, '', 'Basic credentials', 'Bearer invalid.jwt.value', 'Bearer a.b.', 'Bearer a.b.c extra'])(
    'rejects missing or malformed credentials (case %#)', async (auth) => {
      const result = await call(auth);
      expect(result.status).toBe(401);
      expect(result.headers.get('x-correlation-id')).toBe('auth-test');
      expect(result.body).not.toHaveProperty('data');
    },
  );

  it.each([
    { iss: 'wrong-issuer' }, { aud: 'wrong-audience' }, { sub: 'another-operator' },
    { exp: Math.floor(Date.now() / 1000) - 1 }, { nbf: Math.floor(Date.now() / 1000) + 300 },
    { iat: Math.floor(Date.now() / 1000) + 60 }, { exp: undefined },
    { exp: Math.floor(Date.now() / 1000) + 3600 }, { capabilities: ['system.admin'] },
    { capabilities: undefined }, { capabilities: 'ledger.read' },
  ])('rejects invalid verified claims (case %#)', async (overrides) => {
    const payload = Object.fromEntries(Object.entries(overrides).filter(([, value]) => value !== undefined));
    const now = Math.floor(Date.now() / 1000);
    const base: Record<string, unknown> = { sub: 'demo-operator', iss: 'urn:ledgersentinel:test',
      aud: 'urn:ledgersentinel:api', iat: now, exp: now + 300, capabilities: ['ledger.read'], ...payload };
    for (const [field, value] of Object.entries(overrides)) { if (value === undefined) delete base[field]; }
    const signed = jwt.sign(base, { secret: key, algorithm: 'HS256' });
    expect((await call(`Bearer ${signed}`)).status).toBe(401);
  });

  it('rejects a wrong signature and an unapproved signing algorithm', async () => {
    const now = Math.floor(Date.now() / 1000);
    const badSignature = jwt.sign({ sub: 'demo-operator', iss: 'urn:ledgersentinel:test',
      aud: 'urn:ledgersentinel:api', iat: now, exp: now + 300, capabilities: ['ledger.read'] },
    { secret: randomBytes(32), algorithm: 'HS256' });
    expect((await call(`Bearer ${badSignature}`)).status).toBe(401);
    expect((await call(`Bearer ${token({}, 'HS384')}`)).status).toBe(401);
  });

  it('runs AuthN before AuthZ and never grants capabilities from client input', async () => {
    const result = await call(`Bearer ${token()}`, '/v1/auth-probe/reverse', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Actor-Id': 'demo-operator',
        'X-Capabilities': 'ledger.reverse' },
      body: '{"actor":{"actorId":"demo-operator","capabilities":["ledger.reverse"]}}',
    });
    expect(result.status).toBe(403);
    expect(result.body).not.toHaveProperty('data');
    expect((await call(`Bearer ${token({ capabilities: ['ledger.reverse'] })}`,
      '/v1/auth-probe/reverse', { method: 'POST' })).status).toBe(201);
  });

  it('allows only explicit public metadata and supports a protected handler override', async () => {
    expect((await call(undefined, '/v1/auth-probe/public')).status).toBe(200);
    expect((await call(undefined, '/v1/public-class-probe/protected')).status).toBe(401);
    expect((await call(`Bearer ${token()}`, '/v1/public-class-probe/protected')).status).toBe(200);
  });

  it('rejects duplicate Authorization headers even when Node exposes only one value', async () => {
    const signed = token();
    const status = await new Promise<number | undefined>((resolve, reject) => {
      const request = sendRequest(`${url}/v1/auth-probe`, { agent: false, headers: [
        'Host', new URL(url).host, 'Authorization', `Bearer ${signed}`, 'Authorization', `Bearer ${signed}`,
      ] }, (response) => { response.resume(); resolve(response.statusCode); });
      request.on('error', reject);
      request.end();
    });
    expect(status).toBe(401);
  });

  it('does not accept cookies or query parameters as bearer-token substitutes', async () => {
    expect((await call(undefined, `/v1/auth-probe?token=${token()}`, {
      headers: { Cookie: `access_token=${token()}` },
    })).status).toBe(401);
  });
});

describe('operator authentication startup configuration', () => {
  it.each([
    { LOCAL_DEMO_MODE: null }, { LOCAL_DEMO_MODE: 'false' }, { OPERATOR_JWT_SECRET: null },
    { OPERATOR_JWT_SECRET: 'short' }, { OPERATOR_JWT_ISSUER: null }, { OPERATOR_JWT_AUDIENCE: null },
  ])('refuses unsafe/missing configuration without exposing it (case %#)', async (overrides) => {
    const builder = Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ConfigService)
      .useValue(buildOperatorConfiguration(overrides));
    await expect(builder.compile()).rejects.toThrow('Invalid operator authentication configuration');
  });
});
