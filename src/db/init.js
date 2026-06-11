// Crea le tabelle (schema.sql) e, con --seed, carica i dati di esempio.
// Uso: node src/db/init.js [--seed]
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { pool } from './pool.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

async function run() {
  const schema = await readFile(join(root, 'db', 'schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('✓ schema applicato');

  if (process.argv.includes('--seed')) {
    const seed = await readFile(join(root, 'db', 'seed.sql'), 'utf8');
    await pool.query(seed);
    console.log('✓ dati di esempio caricati');
  }
  await pool.end();
}

run().catch((e) => { console.error('✗ init fallito:', e.message); process.exit(1); });
