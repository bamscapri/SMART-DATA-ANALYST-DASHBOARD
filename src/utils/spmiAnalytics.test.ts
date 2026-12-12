import test from 'node:test';
import assert from 'node:assert/strict';
import { AL_HASRA_SPMI_RECORDS, AL_HASRA_ORGANIZATIONS, AL_HASRA_SPMI_ROWS } from '../data/spmiData';
import {
  INITIAL_SPMI_FILTERS,
  computeAchievementPct,
  classifyAchievementStatus,
  validateAndNormalizeSpmiRecords,
  computeSpmiAnalytics,
  extractSpmiRawFromDatasetRows,
  formatSpmiNumber,
} from './spmiAnalytics';
import { SPMI_REPORT_TYPES, buildSpmiOfficialReport } from './spmiReports';

test('Islamic Center Al Hasra is strictly classified as Program Unit under Foundation, not independent school', () => {
  const ic = AL_HASRA_ORGANIZATIONS.find(o => o.name === 'Islamic Center Al Hasra');
  assert.ok(ic);
  assert.equal(ic.unitType, 'Program Unit');
  assert.equal(ic.parentOrganization, 'Yayasan Al Hasra');
});

test('Unverified records (Draft / Pending Verification) are excluded from official KPI achievement calculations', () => {
  const { validation } = validateAndNormalizeSpmiRecords(AL_HASRA_SPMI_RECORDS);
  assert.ok(validation.excludedUnverifiedCount >= 3);
  assert.equal(
    validation.verifiedOfficialCount + validation.excludedUnverifiedCount + validation.duplicateCount + validation.invalidOrgCount,
    AL_HASRA_SPMI_RECORDS.length
  );

  // Inject an extreme fake unverified record (999%) and confirm KPI ignores it
  const tampered = [
    ...AL_HASRA_SPMI_RECORDS,
    {
      ...AL_HASRA_SPMI_RECORDS[0],
      record_id: 'SPMI-FAKE-UNVERIFIED',
      indicator_code: 'FAKE-01',
      target_value: 100,
      actual_value: 999,
      approval_status: 'Pending Verification' as const,
    },
  ];
  const baseResult = computeSpmiAnalytics(AL_HASRA_SPMI_RECORDS, INITIAL_SPMI_FILTERS);
  const tamperedResult = computeSpmiAnalytics(tampered, INITIAL_SPMI_FILTERS);

  assert.equal(baseResult.kpis.overallAchievementPct, tamperedResult.kpis.overallAchievementPct);
  assert.equal(tamperedResult.excludedRecords.some(r => r.record_id === 'SPMI-FAKE-UNVERIFIED'), true);
});

test('Missing actual values return null, classify as N/A, and format as N/A without fabricating numbers', () => {
  assert.equal(computeAchievementPct(null, 90), null);
  assert.equal(classifyAchievementStatus(null), 'N/A');
  assert.equal(formatSpmiNumber(null, '%'), 'N/A');

  const res = computeSpmiAnalytics(AL_HASRA_SPMI_RECORDS, INITIAL_SPMI_FILTERS);
  const missingRec = res.verifiedRecords.find(r => r.record_id === 'SPMI-2517');
  assert.ok(missingRec);
  assert.equal(missingRec.actual_value, null);
  assert.equal(missingRec.achievement_pct, null);
  assert.equal(missingRec.achievement_status, 'N/A');
});

test('Duplicate records and unknown organizational units are detected and excluded', () => {
  const withDupAndBadOrg = [
    ...AL_HASRA_SPMI_RECORDS,
    { ...AL_HASRA_SPMI_RECORDS[0], record_id: 'SPMI-DUP-01' }, // duplicate unit+code+year+sem+month
    { ...AL_HASRA_SPMI_RECORDS[0], record_id: 'SPMI-BAD-ORG', school_unit: 'Sekolah Luar Yayasan' },
  ];
  const res = computeSpmiAnalytics(withDupAndBadOrg, INITIAL_SPMI_FILTERS);
  assert.equal(res.validation.duplicateCount, 1);
  assert.equal(res.validation.invalidOrgCount, 1);
  assert.equal(res.verifiedRecords.some(r => r.record_id === 'SPMI-DUP-01'), false);
  assert.equal(res.verifiedRecords.some(r => r.record_id === 'SPMI-BAD-ORG'), false);
});

test('Consistent 10-dimension filters and authorized unit RBAC scope update KPIs, charts, and 12-section report identically', () => {
  const smkFiltered = computeSpmiAnalytics(AL_HASRA_SPMI_RECORDS, {
    ...INITIAL_SPMI_FILTERS,
    schoolUnit: 'SMK Al Hasra',
  });
  assert.equal(smkFiltered.unitComparisons.length, 1);
  assert.equal(smkFiltered.unitComparisons[0].unitName, 'SMK Al Hasra');
  assert.ok(smkFiltered.kpis.overdueActionsCount >= 2);

  // Authorized scope lock overrides filters to only SMP Al Hasra
  const smpScoped = computeSpmiAnalytics(AL_HASRA_SPMI_RECORDS, INITIAL_SPMI_FILTERS, 'SMP Al Hasra');
  assert.equal(smpScoped.unitComparisons.length, 1);
  assert.equal(smpScoped.unitComparisons[0].unitName, 'SMP Al Hasra');
  assert.ok(smpScoped.narrative12SectionsMarkdown.includes('### 1. Judul Analisis'));
  assert.ok(smpScoped.narrative12SectionsMarkdown.includes('### 12. Timestamp Analisis'));
});

test('Predictive analytics refuses projection when fewer than 4 historical verified periods exist', () => {
  const twoPeriods = AL_HASRA_SPMI_RECORDS.filter(r => r.month === '2024-09' || r.month === '2025-02');
  const res = computeSpmiAnalytics(twoPeriods, INITIAL_SPMI_FILTERS);
  assert.equal(res.predictiveAssessment.available, false);
  assert.equal(res.predictiveAssessment.projectedNextMonthPct, null);
  assert.ok(res.predictiveAssessment.explanation.includes('di bawah ambang minimum 4 periode'));
});

test('extractSpmiRawFromDatasetRows cleanly round-trips tabular dataset rows', () => {
  const extracted = extractSpmiRawFromDatasetRows(AL_HASRA_SPMI_ROWS);
  assert.equal(extracted.length, AL_HASRA_SPMI_RECORDS.length);
  const res = computeSpmiAnalytics(extracted, INITIAL_SPMI_FILTERS);
  assert.ok(res.heatmapMatrix.cells.length > 0);
  assert.ok(res.radarByStandard.length > 0);
  assert.ok(res.statusDistribution.length > 0);
});

test('All 8 official Indonesian SPMI report types render grounded data, Islamic Center Unit Program note, and advisory approval notice', () => {
  const res = computeSpmiAnalytics(AL_HASRA_SPMI_RECORDS, INITIAL_SPMI_FILTERS);
  assert.equal(SPMI_REPORT_TYPES.length, 8);
  for (const rType of SPMI_REPORT_TYPES) {
    const built = buildSpmiOfficialReport(rType, res);
    assert.equal(built.reportType, rType);
    assert.ok(built.sections.length === 7);
    assert.ok(built.markdown.includes('Unit Program di bawah Yayasan Al Hasra'));
    assert.ok(built.markdown.includes('persetujuan pejabat berwenang Yayasan Al Hasra'));
    assert.ok(built.markdown.includes('spmi_indicator_achievements'));
  }
});
