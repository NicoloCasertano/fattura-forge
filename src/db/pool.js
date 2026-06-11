// Connessione PostgreSQL condivisa. Legge le variabili PG* dall'ambiente (.env).
import pg from 'pg';

export const pool = new pg.Pool({
  host: process.env.PGHOST || 'localhost',
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'fattura_forge',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'postgres',
  max: 10,
});

export const q = (text, params) => pool.query(text, params);
