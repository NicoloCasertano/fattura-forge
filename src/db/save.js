// Salva un ordine di pagamento parsato (testata + righe) in PostgreSQL.
// Ritorna l'id dell'ordine inserito/aggiornato. Transazionale.
import { pool } from './pool.js';

export async function saveOrdine(ordine) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `INSERT INTO ordini_pagamento
         (numero_ordine, data_ordine, cliente_nome, cliente_piva, cliente_indirizzo,
          cliente_email, valuta, file_origine, formato_origine, stato)
       VALUES ($1, COALESCE($2, CURRENT_DATE), $3, $4, $5, $6, COALESCE($7,'EUR'), $8, $9, 'importato')
       ON CONFLICT (numero_ordine, cliente_nome)
       DO UPDATE SET data_ordine = EXCLUDED.data_ordine,
                     cliente_piva = EXCLUDED.cliente_piva,
                     cliente_indirizzo = EXCLUDED.cliente_indirizzo,
                     cliente_email = EXCLUDED.cliente_email,
                     file_origine = EXCLUDED.file_origine,
                     formato_origine = EXCLUDED.formato_origine
       RETURNING id`,
      [ordine.numero_ordine, ordine.data_ordine || null, ordine.cliente_nome,
       ordine.cliente_piva || null, ordine.cliente_indirizzo || null,
       ordine.cliente_email || null, ordine.valuta || null,
       ordine.file_origine || null, ordine.formato_origine || null]
    );
    const ordineId = rows[0].id;

    // Righe rigenerate da zero per idempotenza.
    await client.query('DELETE FROM righe_ordine WHERE ordine_id = $1', [ordineId]);
    let pos = 1;
    for (const r of ordine.righe || []) {
      await client.query(
        `INSERT INTO righe_ordine
           (ordine_id, descrizione, quantita, prezzo_unitario, aliquota_iva, posizione)
         VALUES ($1, $2, $3, $4, COALESCE($5,22), $6)`,
        [ordineId, r.descrizione, r.quantita ?? 1, r.prezzo_unitario ?? 0, r.aliquota_iva, pos++]
      );
    }

    await client.query('COMMIT');
    return ordineId;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
