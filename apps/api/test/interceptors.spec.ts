import { ConflictException, Controller, Get, Header, HttpCode, Logger, Module, Post, Req } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';

import { AppModule } from '../src/app.module';
import { configureHttpApplication } from '../src/main';
import { PaginatedResult } from '../src/interceptors/response.interceptor';
import type { RequestWithContext } from '../src/interfaces/request-context.interface';
import { Public } from '../src/decorators/public.decorator';
import { buildOperatorConfiguration } from './operator-auth-fixture';

@Controller('interceptor-probe')
@Public()
class InterceptorProbeController {
  @Get('plain/:id')
  plain() { return { amount: '1.00' }; }

  @Post('echo')
  echo() { return { accepted: true }; }

  @Get('wrapped')
  wrapped() { return { data: { amount: '1.00' }, meta: { correlationId: 'old-request' } }; }

  @Get('page')
  page() { return new PaginatedResult([{ id: 'second' }], { page: 2, limit: 1, total: 2, pages: 2 }); }

  @Get('wrapped-page')
  wrappedPage() {
    return { data: [], meta: { page: 1, limit: 20, total: 0, pages: 0, correlationId: 'old-request' } };
  }

  @Get('invalid-page')
  invalidPage() { return new PaginatedResult([], { page: 1, limit: 20, total: 10, pages: 0 }); }

  @Get('invalid-wrapped-page')
  invalidWrappedPage() {
    return { data: [], meta: { page: 1, limit: 20, total: 10, pages: 0, correlationId: 'old-request' } };
  }

  @Get('business-fields')
  businessFields() { return { data: 'business', meta: { label: 'domain field' }, other: true }; }

  @Get('problem')
  @HttpCode(409)
  @Header('Content-Type', 'application/problem+json')
  problem(@Req() request: RequestWithContext) {
    return { type: 'about:blank', title: 'Conflict', status: 409, code: 'CONFLICT',
      correlationId: request.context?.correlationId };
  }

  @Get('conflict')
  conflict() { throw new ConflictException('Safe conflict'); }

  @Get('unexpected')
  unexpected() { throw new Error('Internal test failure'); }

  @Get('empty')
  @HttpCode(204)
  empty() { return undefined; }

  @Get('null')
  nullValue() { return null; }
}

@Module({ imports: [AppModule], controllers: [InterceptorProbeController] })
class InterceptorProbeModule {}

describe('globally composed response and logging interceptors', () => {
  let app: NestExpressApplication;
  let url: string;
  let logEntries: unknown[] = [];

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [InterceptorProbeModule] })
      .overrideProvider(ConfigService).useValue(buildOperatorConfiguration()).compile();
    app = module.createNestApplication<NestExpressApplication>({ rawBody: true, logger: false });
    configureHttpApplication(app);
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });
  beforeEach(() => {
    logEntries = [];
    jest.spyOn(Logger.prototype, 'log').mockImplementation((message: unknown) => { logEntries.push(message); });
  });
  afterAll(async () => { await app.close(); });

  async function get(path: string) {
    const response = await fetch(`${url}/v1/interceptor-probe/${path}`, {
      headers: { 'X-Correlation-Id': 'current-request' },
    });
    const body: unknown = await response.json();
    return { response, body };
  }

  it.each(['plain/resource', 'wrapped'])('emits exactly one success envelope (%s)', async (path) => {
    const { response, body } = await get(path);
    expect(response.status).toBe(200);
    expect(body).toEqual({ data: { amount: '1.00' }, meta: { correlationId: 'current-request' } });
  });

  it('preserves checked pagination metadata with the current request ID', async () => {
    expect((await get('page')).body).toEqual({ data: [{ id: 'second' }], meta: {
      page: 2, limit: 1, total: 2, pages: 2, correlationId: 'current-request',
    } });
    expect((await get('wrapped-page')).body).toEqual({ data: [], meta: {
      page: 1, limit: 20, total: 0, pages: 0, correlationId: 'current-request',
    } });
  });

  it.each(['invalid-page', 'invalid-wrapped-page'])(
    'rejects inconsistent pagination instead of emitting misleading metadata (%s)', async (path) => {
    const { response, body } = await get(path);
    expect(response.status).toBe(500);
    expect(body).not.toHaveProperty('data');
  });

  it('keeps domain objects with data/meta fields inside the success data', async () => {
    expect((await get('business-fields')).body).toEqual({
      data: { data: 'business', meta: { label: 'domain field' }, other: true },
      meta: { correlationId: 'current-request' },
    });
  });

  it('preserves problem status/content type and never adds a success envelope', async () => {
    const { response, body } = await get('problem');
    expect(response.status).toBe(409);
    expect(response.headers.get('content-type')).toContain('application/problem+json');
    expect(body).toEqual({ type: 'about:blank', title: 'Conflict', status: 409,
      code: 'CONFLICT', correlationId: 'current-request' });
  });

  it.each([['conflict', 409], ['unexpected', 500]] as const)(
    'leaves thrown failures outside success mapping (%s)', async (path, status) => {
      const result = await get(path);
      expect(result.response.status).toBe(status);
      expect(result.body).not.toHaveProperty('data');
      expect(logEntries).toHaveLength(1);
      expect(logEntries[0]).toMatchObject({ status, outcome: 'error', correlationId: 'current-request' });
    },
  );

  it('preserves a bodyless 204 and wraps an explicit null success', async () => {
    const response = await fetch(`${url}/v1/interceptor-probe/empty`);
    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    expect((await get('null')).body).toEqual({ data: null, meta: { correlationId: 'current-request' } });
  });

  it('logs only safe request metadata, excluding headers, paths, queries, and payloads', async () => {
    await fetch(`${url}/v1/interceptor-probe/plain/secret-path?token=secret-query`, {
      headers: { Authorization: 'Bearer secret-token', Cookie: 'session=secret-cookie',
        'X-Correlation-Id': 'safe-log-id' },
    });
    await fetch(`${url}/v1/interceptor-probe/echo`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: '{"password":"secret-body"}',
    });
    expect(logEntries).toHaveLength(2);
    expect(logEntries[0]).toMatchObject({
      correlationId: 'safe-log-id', method: 'GET', route: 'InterceptorProbeController.plain',
      status: 200, outcome: 'success',
    });
    const entry = logEntries[0];
    if (typeof entry !== 'object' || entry === null || !('durationMs' in entry)) {
      throw new Error('Expected duration metadata');
    }
    expect(typeof entry.durationMs).toBe('number');
    expect(entry.durationMs).toBeGreaterThanOrEqual(0);
    expect(Object.keys(entry).sort()).toEqual(
      ['correlationId', 'method', 'route', 'status', 'outcome', 'durationMs'].sort(),
    );
    expect(JSON.stringify(logEntries)).not.toContain('secret-');
  });
});
