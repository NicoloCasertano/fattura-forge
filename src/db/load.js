// Carica un ordine da PostgreSQL e lo restituisce come JSON pronto per i generatori.
// Calcola imponibile, iva e totale aggregati.
import { pool } from './pool.js';

export async function loadOrdineJson(ordineId) {
  const head = await pool.query('SELECT * FROM ordini_pagamento WHERE id = $1', [ordineId]);
  if (head.rowCount === 0) throw new Error(`Ordine ${ordineId} non trovato`);
  const o = head.rows[0];

  const { rows: righe } = await pool.query(
    'SELECT * FROM righe_ordine WHERE ordine_id = $1 ORDER BY posizione', [ordineId]
  );

  const righeCalc = righe.map((r) => {
    const quantita = Number(r.quantita);
    const prezzo = Number(r.prezzo_unitario);
    const iva = Number(r.aliquota_iva);
    const imponibile = +(quantita * prezzo).toFixed(2);
    const importoIva = +(imponibile * iva / 100).toFixed(2);
    return {
      descrizione: r.descrizione, quantita, prezzo_unitario: prezzo,
      aliquota_iva: iva, imponibile, importo_iva: importoIva,
      totale_riga: +(imponibile + importoIva).toFixed(2),
    };
  });

  const imponibile = +righeCalc.reduce((s, r) => s + r.imponibile, 0).toFixed(2);
  const iva = +righeCalc.reduce((s, r) => s + r.importo_iva, 0).toFixed(2);
  const totale = +(imponibile + iva).toFixed(2);

  return {
    ordine_id: o.id,
    numero_ordine: o.numero_ordine,
    data_ordine: o.data_ordine,
    valuta: o.valuta,
    cliente: {
      nome: o.cliente_nome, piva: o.cliente_piva,
      indirizzo: o.cliente_indirizzo, email: o.cliente_email,
    },
    emittente: {
      nome: process.env.EMITTENTE_NOME || 'Acme S.r.l.',
      piva: process.env.EMITTENTE_PIVA || 'IT01234567890',
      indirizzo: process.env.EMITTENTE_INDIRIZZO || 'Via Roma 1, Milano',
      iban: process.env.EMITTENTE_IBAN || 'IT00...',
      email: process.env.EMITTENTE_EMAIL || 'info@acme.example',
    },
    righe: righeCalc,
    totali: { imponibile, iva, totale },
  };
}

export async function registraDocumento(ordineId, tipo, percorso, totale) {
  await pool.query(
    `INSERT INTO documenti_generati (ordine_id, tipo, percorso_file, totale)
     VALUES ($1, $2, $3, $4)`,
    [ordineId, tipo, percorso, totale]
  );
  await pool.query(`UPDATE ordini_pagamento SET stato = 'generato' WHERE id = $1`, [ordineId]);
}
