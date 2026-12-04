import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ACCOUNTS_REPOSITORY, JOURNAL_ENTRIES_REPOSITORY } from '../ledger/domain/ledger.repository.port';
import { AccountsRepository } from './repositories/accounts.repository';
import { JournalEntriesRepository } from './repositories/journal-entries.repository';
import { LEDGER_UNIT_OF_WORK } from './financial-unit-of-work.port';
import { FinancialUnitOfWorkRepository } from './repositories/financial-unit-of-work';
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
    { provide: LEDGER_UNIT_OF_WORK, useClass: FinancialUnitOfWorkRepository },
    { provide: ACCOUNTS_REPOSITORY, useClass: AccountsRepository },
    { provide: JOURNAL_ENTRIES_REPOSITORY, useClass: JournalEntriesRepository },
  ],
  exports: [DATABASE, DATABASE_HEALTH, LEDGER_UNIT_OF_WORK, ACCOUNTS_REPOSITORY, JOURNAL_ENTRIES_REPOSITORY],
})
export class DatabaseModule {}
