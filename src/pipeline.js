// Pipeline end-to-end:
//   1. ingestione file ordine (pdf/docx/xlsx/csv) -> PostgreSQL
//   2. lettura ordine dal DB come JSON con totali calcolati
//   3. generazione fattura pro forma in docx + pdf + xlsx
//   4. registrazione documenti nel DB
//
// Uso:
//   node src/pipeline.js <file...>     pipeline reale (richiede PostgreSQL)
//   node src/pipeline.js --demo        demo senza DB: usa un ordine di esempio in memoria
import { ingestFile } from './parse/ingest.js';
import { generaDaJson } from './generate/index.js';

const ordineDemo = {
  ordine_id: 0,
  numero_ordine: 'ORD-2026-0001',
  data_ordine: new Date(),
  valuta: 'EUR',
  cliente: { nome: 'Beta Costruzioni S.p.A.', piva: 'IT09876543210',
    indirizzo: 'Corso Italia 22, 10100 Torino (TO)', email: 'acquisti@beta.example' },
  emittente: { nome: process.env.EMITTENTE_NOME || 'Acme S.r.l.',
    piva: process.env.EMITTENTE_PIVA || 'IT01234567890',
    indirizzo: process.env.EMITTENTE_INDIRIZZO || 'Via Roma 1, 20100 Milano (MI)',
    iban: process.env.EMITTENTE_IBAN || 'IT60X0542811101000000123456',
    email: process.env.EMITTENTE_EMAIL || 'amministrazione@acme.example' },
  righe: [
    { descrizione: 'Consulenza progettuale', quantita: 10, prezzo_unitario: 80, aliquota_iva: 22, imponibile: 800, importo_iva: 176, totale_riga: 976 },
    { descrizione: 'Sviluppo software', quantita: 25, prezzo_unitario: 65, aliquota_iva: 22, imponibile: 1625, importo_iva: 357.5, totale_riga: 1982.5 },
    { descrizione: 'Canone manutenzione', quantita: 1, prezzo_unitario: 1200, aliquota_iva: 22, imponibile: 1200, importo_iva: 264, totale_riga: 1464 },
  ],
  totali: { imponibile: 3625, iva: 797.5, totale: 4422.5 },
};

async function demo() {
  console.log('▶ DEMO (nessun DB): genero pro forma da ordine di esempio\n');
  await generaDaJson(ordineDemo);
  console.log('\n✓ demo completata, vedi cartella output/');
}

async function reale(files) {
  const { loadOrdineJson, registraDocumento } = await import('./db/load.js');
  const { pool } = await import('./db/pool.js');
  try {
    for (const file of files) {
      console.log(`\n▶ Ordine: ${file}`);
      const id = await ingestFile(file);                 // step 1+2
      const ordine = await loadOrdineJson(id);            // step 3 (JSON)
      const docs = await generaDaJson(ordine);            // step 3 (generazione)
      for (const d of docs) await registraDocumento(id, d.tipo, d.percorso, d.totale); // step 4
    }
    console.log('\n✓ pipeline completata');
  } finally {
    await pool.end();
  }
}

const args = process.argv.slice(2);
if (args.includes('--demo') || args.length === 0) {
  await demo();
} else {
  await reale(args);
}
