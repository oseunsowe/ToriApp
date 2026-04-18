import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import * as schema from './schema';

// Create a connection pool — reuse connections, don't reconnect per query
const pool = mysql.createPool({
  uri: process.env.DATABASE_URL ?? 'mysql://root:@localhost:3306/toriapp_dev',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '+00:00', // Always UTC in DB
});

export const db = drizzle(pool, {
  schema,
  mode: 'default',
  logger: process.env.NODE_ENV === 'development',
});

export type DB = typeof db;
