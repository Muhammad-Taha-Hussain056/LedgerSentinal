import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DATABASE_HEALTH } from './database-health.port';
import {
  DATABASE, DATABASE_RESOURCE_FACTORY, DatabaseProvider, createDatabaseResource,
} from './database.provider';

@Module({
  imports: [ConfigModule],
  providers: [
    { provide: DATABASE_RESOURCE_FACTORY, useValue: createDatabaseResource },
    { provide: DATABASE, useClass: DatabaseProvider },
    { provide: DATABASE_HEALTH, useExisting: DATABASE },
  ],
  exports: [DATABASE, DATABASE_HEALTH],
})
export class DatabaseModule {}
