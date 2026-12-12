import test from 'node:test';
import assert from 'node:assert/strict';
import {
  runWelchTTest,
  runOneWayAnova,
  runChiSquareTest,
  runIntelligencePipeline,
  executeDeterministicQuery,
} from './intelligenceEngine';
import type { StoredDataset } from '../data/seedDatasets';

test('Inferential statistical tests compute valid t, F, chi-square statistics and p-values', () => {
  const rows = [
    { Segment: 'Enterprise', Tier: 'Gold', Spend: 500 },
    { Segment: 'Enterprise', Tier: 'Gold', Spend: 540 },
    { Segment: 'Enterprise', Tier: 'Gold', Spend: 520 },
    { Segment: 'Enterprise', Tier: 'Silver', Spend: 510 },
    { Segment: 'Enterprise', Tier: 'Gold', Spend: 530 },
    { Segment: 'SME', Tier: 'Bronze', Spend: 120 },
    { Segment: 'SME', Tier: 'Bronze', Spend: 140 },
    { Segment: 'SME', Tier: 'Silver', Spend: 130 },
    { Segment: 'SME', Tier: 'Bronze', Spend: 150 },
    { Segment: 'SME', Tier: 'Bronze', Spend: 110 },
  ];

  const tRes = runWelchTTest(rows, 'Segment', 'Spend');
  assert.equal(tRes.executed, true);
  assert.ok(tRes.pValue !== null && tRes.pValue < 0.01);
  assert.equal(tRes.significantAt05, true);

  const aRes = runOneWayAnova(rows, 'Segment', 'Spend');
  assert.equal(aRes.executed, true);
  assert.ok(aRes.pValue !== null && aRes.pValue < 0.01);

  const cRes = runChiSquareTest(rows, 'Segment', 'Tier');
  assert.equal(cRes.executed, true);
  assert.ok(cRes.pValue !== null && cRes.pValue < 0.05);
});

test('runIntelligencePipeline executes full pipeline, skips time-series on cross-sectional data, and builds 14 sections', () => {
  const crossSectional: StoredDataset = {
    id: 'ds_survey_test',
    name: 'Survei Kepuasan',
    description: 'Cross sectional',
    fileName: 'survei.csv',
    fileType: 'csv',
    fileSize: 1024,
    uploadedAt: '2025-08-18T00:00:00Z',
    data: [
      { Divisi: 'IT', Kategori: 'Fasilitas', Skor: 88, Usia: 27 },
      { Divisi: 'IT', Kategori: 'Fasilitas', Skor: 92, Usia: 31 },
      { Divisi: 'IT', Kategori: 'Acara', Skor: 85, Usia: 29 },
      { Divisi: 'HR', Kategori: 'Acara', Skor: 70, Usia: 34 },
      { Divisi: 'HR', Kategori: 'Acara', Skor: 72, Usia: 36 },
      { Divisi: 'HR', Kategori: 'Fasilitas', Skor: 74, Usia: 38 },
      { Divisi: 'Finance', Kategori: 'Konsumsi', Skor: 95, Usia: 25 },
      { Divisi: 'Finance', Kategori: 'Konsumsi', Skor: 98, Usia: 26 },
    ],
  };

  const report = runIntelligencePipeline(crossSectional);
  assert.equal(report.analysisMode, 'structured');
  assert.equal(report.eda.timeSeriesSummary.available, false);
  assert.equal(report.forecasting.available, false);
  assert.equal(report.executiveSummary.sections.length, 14);
  assert.ok(report.insights.length >= 6);
  assert.ok(report.chartRecommendations.length >= 2);
  assert.ok(report.rootCause !== null);

  const qRes = executeDeterministicQuery('Divisi mana dengan Skor tertinggi?', crossSectional, report);
  assert.ok(qRes.computedFactsMarkdown.includes('Skor'));
  assert.ok(Array.isArray(qRes.evidenceTable) && qRes.evidenceTable.length === 3);
});

test('runIntelligencePipeline handles empty datasets cleanly without crashing', () => {
  const emptyDs: StoredDataset = {
    id: 'ds_empty',
    name: 'Empty',
    description: 'Empty',
    fileName: 'empty.csv',
    fileType: 'csv',
    fileSize: 0,
    uploadedAt: '2025-01-01T00:00:00Z',
    data: [],
  };

  const report = runIntelligencePipeline(emptyDs);
  assert.equal(report.profile.rowCount, 0);
  assert.equal(report.executiveSummary.sections.length, 14);
  assert.equal(report.mining.anomalies.length, 0);
});
