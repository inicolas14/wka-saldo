import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/features/*/infrastructure/*.table.ts',
  out: './src/shared/infrastructure/db/migrations',
  dialect: 'sqlite',
  driver: 'expo',
});
