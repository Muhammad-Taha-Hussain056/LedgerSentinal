import { defineConfig } from 'drizzle-kit';

// Generation is offline. Schema files arrive in INGESTION-01 after schema approval.
export default defineConfig({
  dialect: 'postgresql', schema: './src/database/schema/**/*.schema.ts', out: './drizzle',
  strict: true, verbose: false,
});
