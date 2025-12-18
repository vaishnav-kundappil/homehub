const { Pool } = require('pg');
const path = require('path');
const dotenv = require('dotenv');

// Load .env from project root (one level up) when running scripts from `server/`
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

let connectionString = process.env.DATABASE_URL;

// If not found, try a plain .env in the current folder as a fallback
if (!connectionString) {
  dotenv.config();
  connectionString = process.env.DATABASE_URL;
}

if (!connectionString) {
  console.error('ERROR: DATABASE_URL is not set in environment. Please add it to .env in project root or set the env var.');
} else {
  // sanitize common user errors like surrounding quotes or accidental spaces
  connectionString = connectionString.trim().replace(/^"|"$/g, '');
}

const poolOptions = {};
if (connectionString) poolOptions.connectionString = connectionString;

if (connectionString && (/sslmode=require/i.test(connectionString) || process.env.NODE_ENV === 'production')) {
  poolOptions.ssl = { rejectUnauthorized: false };
}

const pool = new Pool(poolOptions);

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};
