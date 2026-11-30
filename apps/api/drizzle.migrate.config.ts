import { ConfigService } from '@nestjs/config';
import { defineConfig } from 'drizzle-kit';
import generation from './drizzle.config';
import { migrationDatabaseUrl } from './src/database/database-configuration';

// No dotenv loading or runtime-credential fallback. Gate C remains a human review gate.
export default defineConfig({
  ...generation,
  dbCredentials: { url: migrationDatabaseUrl(new ConfigService()) },
});
