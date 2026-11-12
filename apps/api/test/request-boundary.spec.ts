import { createServer, request as sendRequest } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';

import { correlationIdSchema } from '@project/contracts';

import { CorrelationIdMiddleware } from '../src/middleware/correlation-id.middleware';
import type { RequestWithContext } from '../src/interfaces/request-context.interface';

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
        hostname: '127.0.0.1', port, path, headers: ['Host', `127.0.0.1:${port}`, ...headers],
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
