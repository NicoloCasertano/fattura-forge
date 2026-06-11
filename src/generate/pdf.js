// Genera la fattura pro forma in formato PDF con pdf-lib (puro JS, nessun binario esterno).
import { writeFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { eur, dataIt, numeroProForma } from './format.js';

export async function generaPdf(ordine, outPath) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]); // A4 in punti
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const { width } = page.getSize();
  let y = 800;

  const text = (s, x, opts = {}) => {
    page.drawText(String(s), { x, y, size: opts.size || 10, font: opts.bold ? bold : font, color: rgb(0.1, 0.1, 0.1) });
  };
  const right = (s, xRight, opts = {}) => {
    const f = opts.bold ? bold : font; const size = opts.size || 10;
    const w = f.widthOfTextAtSize(String(s), size);
    page.drawText(String(s), { x: xRight - w, y, size, font: f, color: rgb(0.1, 0.1, 0.1) });
  };
  const nl = (n = 16) => { y -= n; };

  text(`Fattura Pro Forma ${numeroProForma(ordine)}`, 40, { bold: true, size: 18 }); nl(24);
  text(`Data: ${dataIt(ordine.data_ordine)}`, 40); nl(24);

  text('Emittente', 40, { bold: true }); nl();
  text(`${ordine.emittente.nome} — P.IVA ${ordine.emittente.piva}`, 40); nl();
  text(ordine.emittente.indirizzo, 40); nl(24);

  text('Cliente', 40, { bold: true }); nl();
  text(`${ordine.cliente.nome}${ordine.cliente.piva ? ' — P.IVA ' + ordine.cliente.piva : ''}`, 40); nl();
  text(ordine.cliente.indirizzo || '', 40); nl(28);

  // intestazione tabella
  const cols = { desc: 40, qta: 320, prezzo: 400, iva: 470, tot: width - 40 };
  text('Descrizione', cols.desc, { bold: true });
  right('Q.tà', cols.qta, { bold: true });
  right('Prezzo', cols.prezzo, { bold: true });
  right('IVA%', cols.iva, { bold: true });
  right('Totale', cols.tot, { bold: true });
  nl(6);
  page.drawLine({ start: { x: 40, y }, end: { x: width - 40, y }, thickness: 0.5, color: rgb(0.6, 0.6, 0.6) });
  nl(16);

  for (const r of ordine.righe) {
    text(r.descrizione.slice(0, 48), cols.desc);
    right(r.quantita, cols.qta);
    right(eur(r.prezzo_unitario, ordine.valuta), cols.prezzo);
    right(`${r.aliquota_iva}%`, cols.iva);
    right(eur(r.totale_riga, ordine.valuta), cols.tot);
    nl(16);
    if (y < 120) { y = 800; pdf.addPage([595, 842]); }
  }

  nl(10);
  page.drawLine({ start: { x: 320, y }, end: { x: width - 40, y }, thickness: 0.5, color: rgb(0.6, 0.6, 0.6) });
  nl(18);
  text('Imponibile', 330); right(eur(ordine.totali.imponibile, ordine.valuta), cols.tot); nl();
  text('IVA', 330); right(eur(ordine.totali.iva, ordine.valuta), cols.tot); nl();
  text('TOTALE', 330, { bold: true }); right(eur(ordine.totali.totale, ordine.valuta), cols.tot, { bold: true }); nl(28);

  text(`Pagamento su IBAN: ${ordine.emittente.iban}`, 40); nl();
  text('Documento privo di valore fiscale (pro forma).', 40, { size: 8 });

  const bytes = await pdf.save();
  await writeFile(outPath, bytes);
  return outPath;
}
