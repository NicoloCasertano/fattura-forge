// Ingestione: file ordine di pagamento -> oggetto ordine normalizzato -> PostgreSQL.
// Uso: node src/parse/ingest.js <file1> [file2 ...]
//
// Formati tabellari (csv/xlsx): colonne attese (case-insensitive)
//   numero_ordine, cliente_nome, cliente_piva, cliente_indirizzo, cliente_email,
//   descrizione, quantita, prezzo_unitario, aliquota_iva
//   (le info cliente/ordine si ripetono o stanno solo sulla prima riga).
// Formati testuali (pdf/docx): estrazione euristica via etichette "Numero ordine:", "Cliente:", ecc.
import { basename } from 'node:path';
import { readPdfText, readDocxText, readCsvRows, readXlsxRows, rilevaFormato } from './readers.js';
import { saveOrdine } from '../db/save.js';

const norm = (s) => String(s ?? '').trim();
const num = (v) => {
  if (v == null || v === '') return 0;
  return Number(String(v).replace(/\./g, '').replace(',', '.').replace(/[^0-9.\-]/g, '')) || Number(v) || 0;
};
// chiave colonna case-insensitive
const get = (row, key) => {
  const k = Object.keys(row).find((x) => x.toLowerCase().trim() === key);
  return k ? row[k] : undefined;
};

function dalleRighe(rows, file, formato) {
  if (!rows.length) throw new Error('file vuoto');
  const first = rows[0];
  const ordine = {
    numero_ordine: norm(get(first, 'numero_ordine')) || `AUTO-${Date.now()}`,
    cliente_nome: norm(get(first, 'cliente_nome')) || 'Cliente sconosciuto',
    cliente_piva: norm(get(first, 'cliente_piva')),
    cliente_indirizzo: norm(get(first, 'cliente_indirizzo')),
    cliente_email: norm(get(first, 'cliente_email')),
    file_origine: basename(file),
    formato_origine: formato,
    righe: rows
      .filter((r) => norm(get(r, 'descrizione')))
      .map((r) => ({
        descrizione: norm(get(r, 'descrizione')),
        quantita: num(get(r, 'quantita')) || 1,
        prezzo_unitario: num(get(r, 'prezzo_unitario')),
        aliquota_iva: get(r, 'aliquota_iva') != null ? num(get(r, 'aliquota_iva')) : 22,
      })),
  };
  return ordine;
}

function dalTesto(text, file, formato) {
  const pick = (label) => {
    const m = text.match(new RegExp(`${label}\\s*[:#]?\\s*(.+)`, 'i'));
    return m ? m[1].trim() : '';
  };
  // righe nel testo: "descrizione | quantita | prezzo | iva"
  const righe = [];
  for (const line of text.split(/\r?\n/)) {
    const parts = line.split('|').map((p) => p.trim());
    if (parts.length >= 3 && parts[0] && !/descrizione/i.test(parts[0])) {
      righe.push({
        descrizione: parts[0],
        quantita: num(parts[1]) || 1,
        prezzo_unitario: num(parts[2]),
        aliquota_iva: parts[3] != null && parts[3] !== '' ? num(parts[3]) : 22,
      });
    }
  }
  return {
    numero_ordine: pick('Numero ordine') || `AUTO-${Date.now()}`,
    cliente_nome: pick('Cliente') || 'Cliente sconosciuto',
    cliente_piva: pick('P\\.?IVA'),
    cliente_indirizzo: pick('Indirizzo'),
    cliente_email: pick('Email'),
    file_origine: basename(file),
    formato_origine: formato,
    righe,
  };
}

export async function ingestFile(file) {
  const formato = rilevaFormato(file);
  let ordine;
  if (formato === 'csv') ordine = dalleRighe(await readCsvRows(file), file, formato);
  else if (formato === 'xlsx') ordine = dalleRighe(await readXlsxRows(file), file, formato);
  else if (formato === 'pdf') ordine = dalTesto(await readPdfText(file), file, formato);
  else if (formato === 'docx') ordine = dalTesto(await readDocxText(file), file, formato);

  if (!ordine.righe.length) throw new Error(`nessuna riga estratta da ${file}`);
  const id = await saveOrdine(ordine);
  console.log(`✓ ${basename(file)} -> ordine #${id} (${ordine.righe.length} righe)`);
  return id;
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const files = process.argv.slice(2);
  if (!files.length) { console.error('Uso: node src/parse/ingest.js <file...>'); process.exit(1); }
  const ids = [];
  for (const f of files) {
    try { ids.push(await ingestFile(f)); }
    catch (e) { console.error(`✗ ${f}: ${e.message}`); }
  }
  console.log('Ordini importati:', ids.join(', '));
  const { pool } = await import('../db/pool.js');
  await pool.end();
}
