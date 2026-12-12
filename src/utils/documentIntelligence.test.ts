import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  coerceCellValue,
  decodeBufferToText,
  detectCsvDelimiter,
  parseCsvText,
  extractWordHtmlStructure,
  reconstructPdfTableFromItems,
  classifyAnalysisMode,
  parseJsonDatasetPayload,
  parseExcelArrayBuffer,
} from './documentIntelligence';
import { combineParsedDatasets } from './fileParser';

test('coerceCellValue parses US/ID formatted numbers, currency, percentages, and preserves IDs/dates', () => {
  assert.equal(coerceCellValue('Rp 1.250.000'), 1250000);
  assert.equal(coerceCellValue('$1,450.75'), 1450.75);
  assert.equal(coerceCellValue('18.5%'), 18.5);
  assert.equal(coerceCellValue('00123'), '00123');
  assert.equal(coerceCellValue('2025-08-17'), '2025-08-17');
  assert.equal(coerceCellValue('Jakarta'), 'Jakarta');
});

test('decodeBufferToText strips UTF-8 BOM and parseCsvText detects semicolon delimiter', () => {
  const csvStr = '\uFEFFTanggal;Wilayah;Revenue\n2025-01-01;Jakarta;1500000\n2025-01-02;Bandung;950000';
  const buf = new TextEncoder().encode(csvStr).buffer;
  const decoded = decodeBufferToText(buf);
  assert.equal(detectCsvDelimiter(decoded), ';');
  const rows = parseCsvText(decoded);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].Wilayah, 'Jakarta');
  assert.equal(rows[0].Revenue, 1500000);
});

test('parseExcelArrayBuffer parses multi-sheet Excel workbooks and detects formulas', () => {
  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.aoa_to_sheet([
    ['Item', 'Qty', 'Price', 'Total'],
    ['Produk A', 5, 10000, { t: 'n', v: 50000, f: 'B2*C2' }],
    ['Produk B', 3, 20000, { t: 'n', v: 60000, f: 'B3*C3' }],
  ]);
  const ws2 = XLSX.utils.json_to_sheet([{ Cabang: 'Surabaya', Target: 100000 }]);
  XLSX.utils.book_append_sheet(wb, ws1, 'Sales');
  XLSX.utils.book_append_sheet(wb, ws2, 'Targets');

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const parsed = parseExcelArrayBuffer(out);

  assert.equal(parsed.sheets.length, 2);
  assert.equal(parsed.activeSheetName, 'Sales');
  assert.equal(parsed.primaryData.length, 2);
  assert.equal(parsed.primaryData[0].Total, 50000);
  assert.equal(parsed.formulasDetected, 2);
});

test('extractWordHtmlStructure extracts HTML tables, headings, sections, and classifies document mode cleanly', () => {
  const htmlWithTable = `
    <h1>Laporan Kuartalan</h1>
    <p>Ringkasan evaluasi penjualan di seluruh wilayah operasional tahun berjalan.</p>
    <table>
      <tr><th>Wilayah</th><th>Omzet</th></tr>
      <tr><td>Jakarta</td><td>15000000</td></tr>
      <tr><td>Surabaya</td><td>12000000</td></tr>
      <tr><td>Medan</td><td>8000000</td></tr>
      <tr><td>Bandung</td><td>9500000</td></tr>
    </table>
  `;
  const resTable = extractWordHtmlStructure(htmlWithTable, 'laporan.docx');
  assert.equal(resTable.headings.length, 1);
  assert.equal(resTable.extractedTables.length, 1);
  assert.equal(resTable.primaryRows.length, 4);
  assert.equal(resTable.primaryRows[0].Omzet, 15000000);
  assert.equal(
    classifyAnalysisMode({
      fileType: 'docx',
      rows: resTable.primaryRows,
      wordCount: 40,
      extractedTables: resTable.extractedTables,
    }),
    'structured'
  );

  const narrativeHtml = `
    <h1>Kebijakan Kerja Jarak Jauh</h1>
    <p>Seluruh karyawan berhak mengajukan jadwal kerja fleksibel sesuai persetujuan kepala divisi masing-masing selama target pencapaian proyek terpenuhi.</p>
    <h2>Prosedur Pengajuan</h2>
    <p>Pengajuan dilakukan minimal tiga hari sebelum pelaksanaan melalui sistem internal perusahaan agar koordinasi tim tetap berjalan efektif tanpa kendala.</p>
  `;
  const resNarrative = extractWordHtmlStructure(narrativeHtml, 'kebijakan.docx');
  assert.equal(resNarrative.extractedTables.length, 0);
  assert.equal(resNarrative.sections.length, 2);
  assert.equal(
    classifyAnalysisMode({
      fileType: 'docx',
      rows: resNarrative.primaryRows,
      wordCount: 55,
      extractedTables: resNarrative.extractedTables,
    }),
    'document'
  );
});

test('reconstructPdfTableFromItems groups positioned PDF tokens into tabular rows', () => {
  const tokens = [
    { str: 'Region', x: 50, y: 700, width: 40, height: 12 },
    { str: 'Sales', x: 180, y: 700, width: 40, height: 12 },
    { str: 'Jakarta', x: 50, y: 680, width: 40, height: 10 },
    { str: '2500000', x: 180, y: 680, width: 50, height: 10 },
    { str: 'Bandung', x: 50, y: 660, width: 40, height: 10 },
    { str: '1800000', x: 180, y: 660, width: 50, height: 10 },
    { str: 'Surabaya', x: 50, y: 640, width: 45, height: 10 },
    { str: '2100000', x: 180, y: 640, width: 50, height: 10 },
  ];
  const res = reconstructPdfTableFromItems(tokens, 1);
  assert.equal(res.tables.length, 1);
  assert.equal(res.tables[0].rows.length, 3);
  assert.equal(res.tables[0].rows[0].Region, 'Jakarta');
  assert.equal(res.tables[0].rows[0].Sales, 2500000);
});

test('parseJsonDatasetPayload flattens nested API envelopes and combineParsedDatasets merges multi-file schemas', () => {
  const payload = {
    status: 'ok',
    data: [
      { id: 1, meta: { city: 'Jakarta' }, amount: '120000' },
      { id: 2, meta: { city: 'Bali' }, amount: '240000' },
    ],
  };
  const rows = parseJsonDatasetPayload(payload);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].meta_city, 'Jakarta');
  assert.equal(rows[0].amount, 120000);

  const merged = combineParsedDatasets([
    { fileName: 'jan.csv', fileType: 'csv', fileSize: 100, data: [{ A: 1, B: 10 }] },
    { fileName: 'feb.csv', fileType: 'csv', fileSize: 100, data: [{ A: 2, C: 20 }] },
  ]);
  assert.equal(merged.data.length, 2);
  assert.equal(merged.data[0].C, null);
  assert.equal(merged.data[1]._source_file, 'feb.csv');
  assert.ok(merged.warnings.length > 0);
});
