import { createServer, request as sendRequest } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';

import { Controller, Injectable, Module, Post, Req, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';

import { correlationIdSchema } from '@project/contracts';

import { CorrelationIdMiddleware } from '../src/middleware/correlation-id.middleware';
import type { RequestWithContext } from '../src/interfaces/request-context.interface';
import { AppModule } from '../src/app.module';
import { configureHttpApplication, MAX_BODY_BYTES } from '../src/main';
import { Public } from '../src/decorators/public.decorator';
import { buildOperatorConfiguration } from './operator-auth-fixture';

interface BoundaryResult {
  readonly status: number | undefined;
  readonly header: string | string[] | undefined;
  readonly contextId: string;
}

describe('request correlation boundary (HTTP)', () => {
  let module: TestingModule;
  let server: Server;
  let port: number;

  beforeAll(async () => {
    module = await Test.createTestingModule({ providers: [CorrelationIdMiddleware] }).compile();
    const middleware = module.get(CorrelationIdMiddleware);
    server = createServer((request: IncomingMessage, response: ServerResponse) => {
      const contextualRequest: RequestWithContext = request;
      middleware.use(contextualRequest, response, () => {
        // A downstream failure must retain the same correlation header as success.
        response.statusCode = request.url === '/failure' ? 503 : 200;
        response.end(contextualRequest.context?.correlationId);
      });
    });
    await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve); });
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => { if (error) reject(error); else resolve(); });
    });
    await module.close();
  });

  function callBoundary(headers: string[] = [], path = '/'): Promise<BoundaryResult> {
    return new Promise((resolve, reject) => {
      // Raw header arrays preserve duplicates but require an explicit HTTP/1.1 Host.
      const request = sendRequest({
        hostname: '127.0.0.1', port, path, agent: false,
        headers: ['Host', `127.0.0.1:${port}`, ...headers],
      }, (response) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => { chunks.push(chunk); });
        response.on('error', reject);
        response.on('end', () => {
          resolve({
            status: response.statusCode,
            header: response.headers['x-correlation-id'],
            contextId: Buffer.concat(chunks).toString('utf8'),
          });
        });
      });
      request.on('error', reject);
      request.end();
    });
  }

  it.each(['a', 'Request-123_test.trace', 'Z'.repeat(128)])(
    'preserves a valid bounded ID in the response and request context: %s', async (id) => {
      const result = await callBoundary(['X-Correlation-Id', id]);
      expect(result).toEqual({ status: 200, header: id, contextId: id });
    },
  );

  it.each(['', 'a'.repeat(129), '-leading', '.leading', '_leading', 'two words', 'a,b', 'a/b', 'a:b', 'caf\u00e9'])(
    'replaces unsafe input with a safe generated ID (case %#)', async (id) => {
      const result = await callBoundary(['X-Correlation-Id', id]);
      expect(result.status).toBe(200);
      expect(correlationIdSchema.safeParse(result.header).success).toBe(true);
      expect(result.header).not.toBe(id);
      expect(result.contextId).toBe(result.header);
    },
  );

  it.each([
    ['X-Correlation-Id', 'first', 'x-correlation-id', 'second'],
    ['X-Correlation-Id', 'same', 'X-Correlation-Id', 'same'],
  ])('replaces ambiguous duplicate headers (case %#)', async (...headers) => {
    const result = await callBoundary(headers);
    expect(correlationIdSchema.safeParse(result.header).success).toBe(true);
    expect(['first', 'second', 'same']).not.toContain(result.header);
    expect(result.contextId).toBe(result.header);
  });

  it('generates independent IDs for concurrent requests with no supplied ID', async () => {
    const results = await Promise.all(Array.from({ length: 12 }, () => callBoundary()));
    expect(new Set(results.map((result) => result.header)).size).toBe(12);
    for (const result of results) {
      expect(correlationIdSchema.safeParse(result.header).success).toBe(true);
      expect(result.contextId).toBe(result.header);
    }
  });

  it('retains the request ID when downstream handling fails', async () => {
    expect(await callBoundary(['X-Correlation-Id', 'failed-request'], '/failure'))
      .toEqual({ status: 503, header: 'failed-request', contextId: 'failed-request' });
  });
});

const guardedBodies: (Buffer | undefined)[] = [];

@Injectable()
class RawCaptureGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    guardedBodies.push(context.switchToHttp().getRequest<RequestWithContext>().rawBody);
    return true;
  }
}

@Controller('boundary-probe')
@Public()
@UseGuards(RawCaptureGuard)
class BoundaryProbeController {
  @Post()
  capture(@Req() request: RequestWithContext) {
    return { raw: request.rawBody?.toString('base64') };
  }
}

@Module({ imports: [AppModule], controllers: [BoundaryProbeController], providers: [RawCaptureGuard] })
class BoundaryProbeModule {}

describe('native Nest raw-body boundary', () => {
  let app: NestExpressApplication;
  let url: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [BoundaryProbeModule] })
      .overrideProvider(ConfigService).useValue(buildOperatorConfiguration()).compile();
    app = module.createNestApplication<NestExpressApplication>({ rawBody: true, logger: false });
    configureHttpApplication(app);
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });

  afterAll(async () => { await app.close(); });
  beforeEach(() => { guardedBodies.length = 0; });

  function postBody(body: Buffer, headers: Record<string, string> = {}): Promise<{
    status: number | undefined; correlationId: string | string[] | undefined; body: string;
  }> {
    return new Promise((resolve, reject) => {
      const request = sendRequest(`${url}/v1/boundary-probe`, {
        method: 'POST', agent: false, headers: { 'Content-Type': 'application/json', ...headers },
      }, (response) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => { chunks.push(chunk); });
        response.on('error', reject);
        response.on('end', () => { resolve({
          status: response.statusCode, correlationId: response.headers['x-correlation-id'],
          body: Buffer.concat(chunks).toString('utf8'),
        }); });
      });
      request.on('error', reject);
      request.end(body);
    });
  }

  it('preserves original whitespace and Unicode bytes before guards', async () => {
    const body = Buffer.from(' {\n "payer": "\u062a\u0627\u06c1\u0627 \u2603", "amount" : "10.00"\n } ');
    const result = await postBody(body);
    expect(result.status).toBe(201);
    expect(result.body).toContain(body.toString('base64'));
    expect(guardedBodies).toHaveLength(1);
    expect(guardedBodies[0]?.equals(body)).toBe(true);
  });

  it('accepts the exact 256 KiB limit without a second parser consuming the stream', async () => {
    const body = Buffer.from(`{"value":"${'x'.repeat(MAX_BODY_BYTES - 12)}"}`);
    expect(body.length).toBe(MAX_BODY_BYTES);
    expect((await postBody(body)).status).toBe(201);
    // Compare bytes directly rather than deeply matching 256 KiB of Buffer properties.
    expect(guardedBodies).toHaveLength(1);
    expect(guardedBodies[0]?.equals(body)).toBe(true);
  });

  it.each([
    () => Buffer.from(`{"value":"${'x'.repeat(256 * 1024)}"}`),
    () => Buffer.from(`{"value":"${'\u00e9'.repeat(140 * 1024)}"}`),
  ])('rejects oversized byte streams before the guard (case %#)', async (buildBody) => {
    const result = await postBody(buildBody(), { 'X-Correlation-Id': 'too-large' });
    expect(result.status).toBe(413);
    expect(result.correlationId).toBe('too-large');
    expect(guardedBodies).toHaveLength(0);
    expect(result.body).not.toContain('xxxxx');
  });

  it('rejects malformed JSON before the guard while retaining safe correlation', async () => {
    const result = await postBody(Buffer.from('{"secret":"not-to-reflect",}'), {
      'X-Correlation-Id': 'bad/input',
    });
    expect(result.status).toBe(400);
    expect(correlationIdSchema.safeParse(result.correlationId).success).toBe(true);
    expect(guardedBodies).toHaveLength(0);
    expect(result.body).not.toContain('not-to-reflect');
  });

  it('rejects compressed content rather than changing signed bytes before capture', async () => {
    const result = await postBody(gzipSync(Buffer.from('{"value":"test"}')), {
      'Content-Encoding': 'gzip',
    });
    expect(result.status).toBe(415);
    expect(guardedBodies).toHaveLength(0);
    expect(correlationIdSchema.safeParse(result.correlationId).success).toBe(true);
  });
});
