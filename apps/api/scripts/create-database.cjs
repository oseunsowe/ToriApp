const path = require('path');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

function getDatabaseConfig() {
  const databaseUrl = process.env.DATABASE_URL || 'mysql://root:@localhost:3306/toriapp_dev';
  const parsed = new URL(databaseUrl);
  const databaseName = parsed.pathname.replace(/^\//, '');

  if (!databaseName) {
    throw new Error(`DATABASE_URL is missing database name: ${databaseUrl}`);
  }

  return {
    host: parsed.hostname,
    port: Number(parsed.port || '3306'),
    user: decodeURIComponent(parsed.username || 'root'),
    password: decodeURIComponent(parsed.password || ''),
    databaseName,
  };
}

async function main() {
  const { host, port, user, password, databaseName } = getDatabaseConfig();
  const connection = await mysql.createConnection({ host, port, user, password });

  try {
    const escapedDbName = databaseName.replace(/`/g, '``');
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${escapedDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    console.log(`[db:create] Ready: ${databaseName}`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[db:create] Failed: ${message}`);
  process.exit(1);
});
