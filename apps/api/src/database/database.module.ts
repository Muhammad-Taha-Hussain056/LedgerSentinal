import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import {
  DATABASE, DATABASE_RESOURCE_FACTORY, DatabaseProvider, createDatabaseResource,
} from './database.provider';

@Module({
  imports: [ConfigModule],
  providers: [
    { provide: DATABASE_RESOURCE_FACTORY, useValue: createDatabaseResource },
    { provide: DATABASE, useClass: DatabaseProvider },
  ],
  exports: [DATABASE],
})
export class DatabaseModule {}
