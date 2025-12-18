const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

// Ensure env from project root is loaded when running from server/
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config();

const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL_MIGRATIONS,
});
async function runMigrations() {
  try {
    const sqlPath = path.join(__dirname, 'create_tables.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    console.log('Applying migrations...');
    if (!process.env.DATABASE_URL) {
      console.error('ERROR: DATABASE_URL not found in environment. Aborting migration.');
      process.exitCode = 1;
      return;
    }
    await pool.query(sql);
    console.log('Migrations applied successfully');
  } catch (err) {
    console.error('Migration error:', err);
    // Improved handling for "permission denied for schema public"
    if (err && err.code === '42501') {
      let dbUser = '<db_user>';
      let host = '';
      try {
        const parsed = new URL(process.env.DATABASE_URL);
        if (parsed.username) dbUser = parsed.username;
        if (parsed.hostname) host = parsed.hostname;
      } catch (e) {
        // ignore parse errors, keep placeholders
      }

      console.error(
        '\nPermission denied for schema "public". The database user likely lacks privileges to create or modify objects in that schema.\n'
      );

      const isNeon = (host && host.includes('neon')) || (dbUser && dbUser.toLowerCase().includes('neon'));
      if (isNeon) {
        console.error(
`\nDetected a Neon-managed Postgres instance (host: ${host || '<unknown>'}). Neon does NOT allow changing ownership or granting rights on the default public schema.\n` +
'Instead, create a dedicated schema for your app and give the role appropriate privileges, then set the role search_path. Example (run as a Neon admin or via the Neon dashboard):\n'
        );
        console.error(
`-- Replace ${dbUser} with your DB role:
CREATE SCHEMA IF NOT EXISTS app_schema AUTHORIZATION ${dbUser};
GRANT USAGE ON SCHEMA app_schema TO ${dbUser};
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA app_schema TO ${dbUser};
ALTER ROLE ${dbUser} SET search_path = app_schema, public;
\nAfter running the above, rerun this migration. Do NOT run ALTER SCHEMA public OWNER TO ... on Neon; it will fail.`
        );
      } else {
        console.error(
`\nRun one of the following as a database superuser (e.g. via psql as postgres) and then re-run this migration:

-- Replace ${dbUser} and <dbname> with your DB user/name:

-- Grant usage/creation rights on public schema:
GRANT ALL ON SCHEMA public TO ${dbUser};
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${dbUser};

-- Or make ${dbUser} the owner of the schema:
ALTER SCHEMA public OWNER TO ${dbUser};
GRANT ALL ON SCHEMA public TO ${dbUser};

-- Or create a separate schema and grant privileges:
CREATE SCHEMA IF NOT EXISTS my_schema AUTHORIZATION ${dbUser};
GRANT ALL ON SCHEMA my_schema TO ${dbUser};
`
        );
      }
    }
    process.exitCode = 1;
  } finally {
    try {
      await pool.end();
    } catch (e) {
      // ignore
    }
  }
}

if (require.main === module) {
  runMigrations();
}

module.exports = { runMigrations };
