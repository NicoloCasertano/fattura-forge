// Genera la fattura pro forma in formato DOCX usando la libreria `docx`.
import { writeFile } from 'node:fs/promises';
import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, AlignmentType, HeadingLevel, BorderStyle,
} from 'docx';
import { eur, dataIt, numeroProForma } from './format.js';

const cell = (text, opts = {}) => new TableCell({
  children: [new Paragraph({ alignment: opts.align, children: [new TextRun({ text: String(text), bold: opts.bold })] })],
  width: { size: opts.width || 16, type: WidthType.PERCENTAGE },
});

export async function generaDocx(ordine, outPath) {
  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      cell('Descrizione', { bold: true, width: 36 }),
      cell('Q.tà', { bold: true, align: AlignmentType.RIGHT }),
      cell('Prezzo', { bold: true, align: AlignmentType.RIGHT }),
      cell('IVA%', { bold: true, align: AlignmentType.RIGHT }),
      cell('Totale', { bold: true, align: AlignmentType.RIGHT }),
    ],
  });

  const rows = ordine.righe.map((r) => new TableRow({
    children: [
      cell(r.descrizione, { width: 36 }),
      cell(r.quantita, { align: AlignmentType.RIGHT }),
      cell(eur(r.prezzo_unitario, ordine.valuta), { align: AlignmentType.RIGHT }),
      cell(`${r.aliquota_iva}%`, { align: AlignmentType.RIGHT }),
      cell(eur(r.totale_riga, ordine.valuta), { align: AlignmentType.RIGHT }),
    ],
  }));

  const tabella = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 1 }, bottom: { style: BorderStyle.SINGLE, size: 1 },
      left: { style: BorderStyle.SINGLE, size: 1 }, right: { style: BorderStyle.SINGLE, size: 1 },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1 }, insideVertical: { style: BorderStyle.SINGLE, size: 1 },
    },
    rows: [headerRow, ...rows],
  });

  const p = (text, opts = {}) => new Paragraph({ alignment: opts.align, heading: opts.heading,
    children: [new TextRun({ text, bold: opts.bold, size: opts.size })] });

  const doc = new Document({
    sections: [{
      children: [
        p(`Fattura Pro Forma ${numeroProForma(ordine)}`, { heading: HeadingLevel.HEADING_1 }),
        p(`Data: ${dataIt(ordine.data_ordine)}`),
        p(''),
        p('Emittente', { bold: true }),
        p(`${ordine.emittente.nome} — P.IVA ${ordine.emittente.piva}`),
        p(ordine.emittente.indirizzo),
        p(''),
        p('Cliente', { bold: true }),
        p(`${ordine.cliente.nome}${ordine.cliente.piva ? ' — P.IVA ' + ordine.cliente.piva : ''}`),
        p(ordine.cliente.indirizzo || ''),
        p(''),
        tabella,
        p(''),
        p(`Imponibile: ${eur(ordine.totali.imponibile, ordine.valuta)}`, { align: AlignmentType.RIGHT }),
        p(`IVA: ${eur(ordine.totali.iva, ordine.valuta)}`, { align: AlignmentType.RIGHT }),
        p(`TOTALE: ${eur(ordine.totali.totale, ordine.valuta)}`, { align: AlignmentType.RIGHT, bold: true }),
        p(''),
        p(`Pagamento su IBAN: ${ordine.emittente.iban}`),
        p('Documento privo di valore fiscale (pro forma).', { size: 16 }),
      ],
    }],
  });

  const buffer = await Packer.toBuffer(doc);
  await writeFile(outPath, buffer);
  return outPath;
}
