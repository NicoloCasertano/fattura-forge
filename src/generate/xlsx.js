// Genera la fattura pro forma in formato XLSX. Veloce: un solo foglio, niente stili pesanti.
import ExcelJS from 'exceljs';
import { eur, dataIt, numeroProForma } from './format.js';

export async function generaXlsx(ordine, outPath) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Pro Forma');

  ws.columns = [
    { width: 40 }, { width: 12 }, { width: 16 }, { width: 10 }, { width: 16 }, { width: 16 },
  ];

  ws.addRow([`FATTURA PRO FORMA ${numeroProForma(ordine)}`]);
  ws.getCell('A1').font = { bold: true, size: 14 };
  ws.addRow([`Data: ${dataIt(ordine.data_ordine)}`]);
  ws.addRow([]);
  ws.addRow(['Emittente:', ordine.emittente.nome, `P.IVA ${ordine.emittente.piva}`]);
  ws.addRow(['Cliente:', ordine.cliente.nome, ordine.cliente.piva ? `P.IVA ${ordine.cliente.piva}` : '']);
  ws.addRow([ordine.cliente.indirizzo || '']);
  ws.addRow([]);

  const header = ws.addRow(['Descrizione', 'Quantità', 'Prezzo unit.', 'IVA %', 'Imponibile', 'Totale riga']);
  header.font = { bold: true };
  header.eachCell((c) => { c.border = { bottom: { style: 'thin' } }; });

  for (const r of ordine.righe) {
    ws.addRow([
      r.descrizione, r.quantita, eur(r.prezzo_unitario, ordine.valuta),
      r.aliquota_iva, eur(r.imponibile, ordine.valuta), eur(r.totale_riga, ordine.valuta),
    ]);
  }

  ws.addRow([]);
  ws.addRow(['', '', '', '', 'Imponibile', eur(ordine.totali.imponibile, ordine.valuta)]);
  ws.addRow(['', '', '', '', 'IVA', eur(ordine.totali.iva, ordine.valuta)]);
  const tot = ws.addRow(['', '', '', '', 'TOTALE', eur(ordine.totali.totale, ordine.valuta)]);
  tot.font = { bold: true };

  ws.addRow([]);
  ws.addRow([`Pagamento su IBAN: ${ordine.emittente.iban}`]);
  ws.addRow(['Documento privo di valore fiscale (pro forma).']);

  await wb.xlsx.writeFile(outPath);
  return outPath;
}
