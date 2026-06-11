// Lettori a basso livello: ogni funzione apre un file e ne estrae testo o righe tabellari.
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { parse as parseCsv } from 'csv-parse/sync';
import ExcelJS from 'exceljs';
import mammoth from 'mammoth';

// PDF -> testo grezzo. pdf-parse e' CommonJS: import dinamico.
export async function readPdfText(path) {
  const { default: pdfParse } = await import('pdf-parse');
  const buf = await readFile(path);
  const { text } = await pdfParse(buf);
  return text;
}

// DOCX -> testo grezzo.
export async function readDocxText(path) {
  const { value } = await mammoth.extractRawText({ path });
  return value;
}

// CSV -> array di oggetti (prima riga = intestazione).
export async function readCsvRows(path) {
  const content = await readFile(path, 'utf8');
  return parseCsv(content, { columns: true, skip_empty_lines: true, trim: true });
}

// XLSX -> array di oggetti dal primo foglio (prima riga = intestazione).
export async function readXlsxRows(path) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(path);
  const ws = wb.worksheets[0];
  const headers = [];
  const out = [];
  ws.eachRow((row, n) => {
    const values = row.values.slice(1); // values[0] e' sempre vuoto in exceljs
    if (n === 1) { values.forEach((v) => headers.push(String(v).trim())); return; }
    const obj = {};
    headers.forEach((h, i) => { obj[h] = values[i]; });
    out.push(obj);
  });
  return out;
}

export function rilevaFormato(path) {
  const ext = extname(path).toLowerCase().replace('.', '');
  if (ext === 'pdf') return 'pdf';
  if (ext === 'docx') return 'docx';
  if (ext === 'xlsx' || ext === 'xls') return 'xlsx';
  if (ext === 'csv') return 'csv';
  throw new Error(`Formato non supportato: ${ext}`);
}
