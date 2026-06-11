// Orchestratore di generazione: prende un ordine (JSON o id DB) e produce docx + pdf + xlsx.
// Uso CLI: node src/generate/index.js <ordineId> [docx,pdf,xlsx]
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { generaDocx } from './docx.js';
import { generaPdf } from './pdf.js';
import { generaXlsx } from './xlsx.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(root, 'output');

const GEN = { docx: generaDocx, pdf: generaPdf, xlsx: generaXlsx };

// Genera i formati richiesti a partire da un ordine gia' in formato JSON.
export async function generaDaJson(ordine, formati = ['docx', 'pdf', 'xlsx']) {
  await mkdir(OUT, { recursive: true });
  const slug = String(ordine.numero_ordine).replace(/[^\w.-]+/g, '_');
  const risultati = [];
  for (const f of formati) {
    const fn = GEN[f];
    if (!fn) { console.warn(`formato ignoto: ${f}`); continue; }
    const out = join(OUT, `proforma_${slug}.${f}`);
    await fn(ordine, out);
    risultati.push({ tipo: f, percorso: out, totale: ordine.totali.totale });
    console.log(`✓ ${f} -> ${out}`);
  }
  return risultati;
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const id = Number(process.argv[2]);
  const formati = (process.argv[3] || 'docx,pdf,xlsx').split(',');
  if (!id) { console.error('Uso: node src/generate/index.js <ordineId> [docx,pdf,xlsx]'); process.exit(1); }
  const { loadOrdineJson, registraDocumento } = await import('../db/load.js');
  const { pool } = await import('../db/pool.js');
  const ordine = await loadOrdineJson(id);
  const docs = await generaDaJson(ordine, formati);
  for (const d of docs) await registraDocumento(id, d.tipo, d.percorso, d.totale);
  await pool.end();
}
