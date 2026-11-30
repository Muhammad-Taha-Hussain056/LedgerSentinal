import { Module } from '@nestjs/common';

import { GatewayModule } from './gateway.module';
import { OperationsModule } from './operations/operations.module';

@Module({ imports: [GatewayModule, OperationsModule] })
export class AppModule {}
