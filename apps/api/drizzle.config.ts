import type { Config } from 'drizzle-kit';
import { config } from 'dotenv';

config({ path: '../../.env' });

export default {
  schema: './src/db/schema/index.ts',
  out: './src/db/migrations',
  driver: 'mysql2',
  dbCredentials: {
    uri: process.env.DATABASE_URL ?? 'mysql://root:@localhost:3306/toriapp_dev',
  },
  verbose: true,
  strict: true,
} satisfies Config;
