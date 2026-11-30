import 'reflect-metadata';

import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';

import { AppModule } from '../src/app.module';
import { buildOperatorConfiguration } from './operator-auth-fixture';

describe('API module harness', () => {
  it('initializes and resolves the real application module without external services', async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ConfigService).useValue(buildOperatorConfiguration()).compile();

    try {
      await module.init();
      expect(module.get(AppModule)).toBeInstanceOf(AppModule);
    } finally {
      await module.close();
    }
  });
});
