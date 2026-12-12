import test from 'node:test';
import assert from 'node:assert/strict';
import { profileDataset } from './dataProfiler';
import { cleanDataset } from './dataCleaner';
import { evaluateSafeRowExpression, applyEtlTransform, mergeDatasetsByKey } from './etlEngine';

test('profileDataset detects 8 semantic types, Data Quality Score, and readiness checks', () => {
  const sample = [
    { order_id: 'ORD-01', tanggal: '2025-01-01', wilayah: 'Jakarta', revenue: 100000, aktif: 'true', catatan: 'Pesanan reguler pengiriman cepat' },
    { order_id: 'ORD-02', tanggal: '2025-01-02', wilayah: 'Bandung', revenue: 120000, aktif: 'true', catatan: 'Pesanan prioritas pagi' },
    { order_id: 'ORD-03', tanggal: '2025-01-03', wilayah: 'Jakarta', revenue: 110000, aktif: 'false', catatan: 'Permintaan khusus gudang' },
    { order_id: 'ORD-04', tanggal: '2025-01-04', wilayah: 'Surabaya', revenue: null, aktif: 'true', catatan: 'Menunggu konfirmasi pelanggan' },
    { order_id: 'ORD-05', tanggal: '2025-01-05', wilayah: 'Jakarta', revenue: 130000, aktif: 'true', catatan: 'Transaksi ulang bulanan' },
    { order_id: 'ORD-06', tanggal: '2025-01-06', wilayah: 'Medan', revenue: 140000, aktif: 'false', catatan: 'Pengiriman luar pulau' },
  ];

  const report = profileDataset(sample);
  assert.equal(report.rowCount, 6);
  assert.equal(report.missingCells, 1);
  assert.ok(report.quality.overallScore > 80);

  const byName = Object.fromEntries(report.columns.map(c => [c.name, c]));
  assert.equal(byName.order_id.semanticType, 'Identifier');
  assert.equal(byName.tanggal.semanticType, 'DateTime');
  assert.equal(byName.wilayah.semanticType, 'Geographic');
  assert.equal(byName.revenue.semanticType, 'Currency');
  assert.equal(byName.aktif.semanticType, 'Boolean');
  assert.equal(report.readiness.isForecastable, true);
});

test('cleanDataset supports fill_mode, fill_ffill, outlier zscore capping, ISO dates, and column diffs', () => {
  const dirty = [
    { tanggal: '15/01/2025', region: '  jakarta ', sales: 100 },
    { tanggal: '16/01/2025', region: 'JAKARTA', sales: 110 },
    { tanggal: '17/01/2025', region: null, sales: 105 },
    { tanggal: '18/01/2025', region: 'bandung', sales: null },
    { tanggal: '18/01/2025', region: 'bandung', sales: null }, // duplicate row
    { tanggal: '19/01/2025', region: 'Jakarta', sales: 10000 }, // extreme outlier
  ];

  const { cleanedData, report } = cleanDataset(
    dirty,
    [
      { column: 'tanggal', normalizeDateIso: true },
      { column: 'region', missingAction: 'fill_mode', textNormalizeMode: 'titlecase' },
      { column: 'sales', missingAction: 'fill_ffill', outlierAction: 'cap_bounds', outlierMethod: 'iqr' },
    ],
    true
  );

  assert.equal(report.duplicatesRemoved, 1);
  assert.equal(cleanedData.length, 5);
  assert.equal(cleanedData[0].tanggal, '2025-01-15');
  assert.equal(cleanedData[0].region, 'Jakarta');
  assert.equal(cleanedData[2].region, 'Jakarta'); // filled mode after titlecase? mode on pre-titlecase raw values or non-null values
  assert.equal(cleanedData[3].sales, 105); // forward filled
  assert.ok(cleanedData[4].sales < 10000); // capped outlier
  assert.ok(report.columnDiffs.length > 0);
});

test('evaluateSafeRowExpression evaluates safe arithmetic and rejects arbitrary code injection', () => {
  const row = { Revenue: 200, Cost: 120, Qty: 4 };
  assert.equal(evaluateSafeRowExpression('([Revenue] - [Cost]) / [Qty]', row), 20);
  assert.equal(evaluateSafeRowExpression('process.exit(1)', row), null);
  assert.equal(evaluateSafeRowExpression('alert(1)', row), null);
  assert.equal(evaluateSafeRowExpression('[Revenue] / 0', row), null);
});

test('applyEtlTransform runs group_by, calculated_column, date_dimensions and mergeDatasetsByKey validates overlap', () => {
  const rows = [
    { Date: '2025-01-10', Region: 'Jakarta', Revenue: 1000, Cost: 600 },
    { Date: '2025-01-15', Region: 'Jakarta', Revenue: 2000, Cost: 1000 },
    { Date: '2025-02-05', Region: 'Bandung', Revenue: 1500, Cost: 900 },
  ];

  const calc = applyEtlTransform(rows, {
    type: 'calculated_column',
    newColumnName: 'Profit',
    expression: '[Revenue] - [Cost]',
  });
  assert.equal(calc.success, true);
  assert.equal(calc.data[0].Profit, 400);

  const grp = applyEtlTransform(rows, {
    type: 'group_by',
    groupColumns: ['Region'],
    aggregations: [{ column: 'Revenue', fn: 'sum', outputName: 'Total_Rev' }],
  });
  assert.equal(grp.success, true);
  assert.equal(grp.data.length, 2);

  const dims = applyEtlTransform(rows, { type: 'date_dimensions', dateColumn: 'Date' });
  assert.equal(dims.success, true);
  assert.equal(dims.data[0].Date_Quarter, 'Q1-2025');

  const rightTable = [
    { Wilayah: 'Jakarta', Manager: 'Budi' },
    { Wilayah: 'Surabaya', Manager: 'Sari' },
  ];
  const merged = mergeDatasetsByKey({
    leftData: rows,
    rightData: rightTable,
    leftKey: 'Region',
    rightKey: 'Wilayah',
    joinType: 'inner',
  });
  assert.equal(merged.success, true);
  assert.equal(merged.overlapCount, 2);
  assert.equal(merged.data[0].Manager, 'Budi');

  // Must block join when overlapCount === 0
  const zeroOverlap = mergeDatasetsByKey({
    leftData: rows,
    rightData: [{ Wilayah: 'Medan', Manager: 'Andi' }],
    leftKey: 'Region',
    rightKey: 'Wilayah',
    joinType: 'left',
  });
  assert.equal(zeroOverlap.success, false);
  assert.equal(zeroOverlap.overlapCount, 0);
});
