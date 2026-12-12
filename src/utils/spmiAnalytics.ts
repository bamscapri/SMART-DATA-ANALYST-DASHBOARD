import {
  AL_HASRA_ORGANIZATIONS,
  AL_HASRA_SPMI_RECORDS,
  SpmiRawRecord,
  AlHasraUnitType,
} from '../data/spmiData';

export interface SpmiFilterState {
  academicYear: string;
  semester: string;
  month: string;
  organization: string;
  schoolUnit: string;
  program: string;
  qualityStandard: string;
  indicator: string;
  achievementStatus: string;
  correctiveActionStatus: string;
  searchQuery: string;
}

export const INITIAL_SPMI_FILTERS: SpmiFilterState = {
  academicYear: 'ALL',
  semester: 'ALL',
  month: 'ALL',
  organization: 'ALL',
  schoolUnit: 'ALL',
  program: 'ALL',
  qualityStandard: 'ALL',
  indicator: 'ALL',
  achievementStatus: 'ALL',
  correctiveActionStatus: 'ALL',
  searchQuery: '',
};

export interface NormalizedSpmiRecord extends SpmiRawRecord {
  achievement_pct: number | null;
  achievement_status: 'Melampaui Target' | 'Tercapai' | 'Belum Tercapai' | 'N/A';
  gap_value: number | null;
  is_verified: boolean;
  is_duplicate: boolean;
  is_valid_unit: boolean;
  validation_notes: string[];
}

export interface SpmiValidationSummary {
  totalRawRecords: number;
  verifiedOfficialCount: number;
  excludedUnverifiedCount: number;
  duplicateCount: number;
  missingActualCount: number;
  missingEvidenceCount: number;
  invalidOrgCount: number;
  completenessRatePct: number;
  verifiedCoveragePct: number;
  validationChecklist: {
    step: string;
    status: 'PASS' | 'WARNING';
    detail: string;
  }[];
  missingDataImpactNote: string;
}

export interface SpmiKpiSummary {
  overallAchievementPct: number | null;
  avgTarget: number | null;
  avgActual: number | null;
  evidenceCompletionPct: number | null;
  auditFindingsCount: number;
  majorFindingsCount: number;
  correctiveActionCompletionPct: number | null;
  overdueActionsCount: number;
  verifiedRecordsCount: number;
  excludedUnverifiedCount: number;
  missingRecordsCount: number;
}

export interface UnitComparisonRow {
  unitName: string;
  shortName: string;
  unitType: AlHasraUnitType;
  classificationLabel: string;
  verifiedCount: number;
  excludedUnverifiedCount: number;
  avgTarget: number | null;
  avgActual: number | null;
  achievementPct: number | null;
  evidenceCompletePct: number | null;
  auditFindings: number;
  overdueActions: number;
  actionClosurePct: number | null;
}

export interface StandardComparisonRow {
  standard: string;
  verifiedCount: number;
  avgTarget: number | null;
  avgActual: number | null;
  achievementPct: number | null;
  gap: number | null;
  evidenceCompletePct: number | null;
}

export interface HeatmapCell {
  unit: string;
  standard: string;
  achievementPct: number | null;
  verifiedCount: number;
}

export interface TrendPoint {
  month: string;
  achievementPct: number;
  avgActual: number;
  avgTarget: number;
  verifiedCount: number;
  isForecast?: boolean;
}

export interface SpmiRiskItem {
  id: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  unit: string;
  indicatorCode: string;
  indicatorName: string;
  issue: string;
  evidenceStatus: string;
  correctiveActionStatus: string;
  dueDate: string;
  responsibleParty: string;
}

export interface SpmiRecommendationItem {
  id: string;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  unit: string;
  problemSummary: string;
  action: string;
  targetMetric: string;
  timeframe: string;
  responsibleParty: string;
  evidenceBasis: string;
  advisoryNotice: string;
}

export interface SpmiAnalyticsResult {
  reportingPeriodLabel: string;
  organizationalScopeLabel: string;
  analysisTimestamp: string;
  validation: SpmiValidationSummary;
  kpis: SpmiKpiSummary;
  verifiedRecords: NormalizedSpmiRecord[];
  excludedRecords: NormalizedSpmiRecord[];
  unitComparisons: UnitComparisonRow[];
  standardComparisons: StandardComparisonRow[];
  statusDistribution: { name: string; value: number; pct: number }[];
  evidenceStackedByUnit: {
    unit: string;
    Lengkap: number;
    Sebagian: number;
    'Tidak Tersedia': number;
  }[];
  correctiveActionStackedByUnit: {
    unit: string;
    Selesai: number;
    'Dalam Proses': number;
    'Terlambat (Overdue)': number;
    'Belum Dimulai': number;
  }[];
  radarByStandard: {
    standard: string;
    [unitKey: string]: string | number;
  }[];
  heatmapMatrix: {
    units: string[];
    standards: string[];
    cells: HeatmapCell[];
  };
  historicalTrend: TrendPoint[];
  predictiveAssessment: {
    available: boolean;
    historicalPeriodCount: number;
    projectedNextMonthPct: number | null;
    slopePerPeriod: number | null;
    explanation: string;
  };
  diagnosticFindings: {
    lowestUnit: UnitComparisonRow | null;
    lowestStandard: StandardComparisonRow | null;
    gaps: {
      unit: string;
      indicatorCode: string;
      indicatorName: string;
      target: number;
      actual: number | null;
      achievementPct: number | null;
      gap: number | null;
      possibleRootCauseHypothesis: string;
    }[];
  };
  risks: SpmiRiskItem[];
  recommendations: SpmiRecommendationItem[];
  filterOptions: {
    academicYears: string[];
    semesters: string[];
    months: string[];
    organizations: string[];
    schoolUnits: string[];
    programs: string[];
    qualityStandards: string[];
    indicators: string[];
    achievementStatuses: string[];
    correctiveActionStatuses: string[];
  };
  narrative12SectionsMarkdown: string;
}

const VALID_UNIT_MAP = new Map(AL_HASRA_ORGANIZATIONS.map(u => [u.name.toLowerCase(), u]));

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatSpmiNumber(val: number | null | undefined, suffix = ''): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return 'N/A';
  return `${val.toLocaleString('id-ID', { maximumFractionDigits: 2 })}${suffix}`;
}

export function computeAchievementPct(actual: number | null, target: number | null): number | null {
  if (actual === null || target === null || !Number.isFinite(actual) || !Number.isFinite(target) || target <= 0) {
    return null;
  }
  return round2((actual / target) * 100);
}

export function classifyAchievementStatus(
  pct: number | null
): 'Melampaui Target' | 'Tercapai' | 'Belum Tercapai' | 'N/A' {
  if (pct === null) return 'N/A';
  if (pct > 100) return 'Melampaui Target';
  if (pct >= 95) return 'Tercapai';
  return 'Belum Tercapai';
}

/**
 * Step 7 Data Validation Pipeline:
 * 1. Completeness, 2. Data types, 3. Duplicates, 4. Org ownership,
 * 5. Reporting periods, 6. Evidence availability, 7. Approval status gate
 */
export function validateAndNormalizeSpmiRecords(rawRecords: SpmiRawRecord[]): {
  normalized: NormalizedSpmiRecord[];
  validation: SpmiValidationSummary;
} {
  const seenKeys = new Set<string>();
  let duplicateCount = 0;
  let missingActualCount = 0;
  let missingEvidenceCount = 0;
  let invalidOrgCount = 0;
  let invalidTypesOrPeriodCount = 0;
  let unverifiedCount = 0;

  const normalized: NormalizedSpmiRecord[] = rawRecords.map(rec => {
    const notes: string[] = [];
    const orgMatch = VALID_UNIT_MAP.get((rec.school_unit || '').trim().toLowerCase());
    const isValidUnit = Boolean(orgMatch);
    if (!isValidUnit) {
      invalidOrgCount += 1;
      notes.push(`Unit organisasi "${rec.school_unit}" di luar cakupan resmi Yayasan Al Hasra.`);
    }

    const dedupeKey = `${rec.school_unit}|${rec.indicator_code}|${rec.academic_year}|${rec.semester}|${rec.month}`;
    const isDuplicate = seenKeys.has(dedupeKey);
    if (isDuplicate) {
      duplicateCount += 1;
      notes.push(`Duplikasi rekord terdeteksi (${dedupeKey}).`);
    } else {
      seenKeys.add(dedupeKey);
    }

    const targetValid = rec.target_value !== null && typeof rec.target_value === 'number' && Number.isFinite(rec.target_value);
    const actualValid = rec.actual_value !== null && typeof rec.actual_value === 'number' && Number.isFinite(rec.actual_value);
    if (!actualValid) {
      missingActualCount += 1;
      notes.push('Nilai aktual belum tersedia (ditampilkan sebagai N/A).');
    }
    if (!targetValid || !rec.academic_year || !rec.semester || !rec.month) {
      invalidTypesOrPeriodCount += 1;
      notes.push('Periode pelaporan atau target tidak lengkap.');
    }

    if (rec.evidence_status === 'Tidak Tersedia') {
      missingEvidenceCount += 1;
      notes.push('Bukti dukung fisik/digital belum tersedia.');
    }

    const isVerified = rec.approval_status === 'Verified';
    if (!isVerified) {
      unverifiedCount += 1;
      notes.push(`Status "${rec.approval_status}" — dikecualikan dari kalkulasi capaian resmi.`);
    }

    const pct = computeAchievementPct(actualValid ? rec.actual_value : null, targetValid ? rec.target_value : null);
    const gap = actualValid && targetValid ? round2((rec.actual_value as number) - (rec.target_value as number)) : null;

    return {
      ...rec,
      unit_type: orgMatch?.unitType || rec.unit_type,
      achievement_pct: pct,
      achievement_status: classifyAchievementStatus(pct),
      gap_value: gap,
      is_verified: isVerified,
      is_duplicate: isDuplicate,
      is_valid_unit: isValidUnit,
      validation_notes: notes,
    };
  });

  const totalRaw = normalized.length;
  const verifiedOfficialCount = normalized.filter(r => r.is_verified && !r.is_duplicate && r.is_valid_unit).length;
  const completenessRatePct =
    totalRaw > 0 ? round2(((totalRaw - missingActualCount) / totalRaw) * 100) : 0;
  const verifiedCoveragePct =
    totalRaw > 0 ? round2((verifiedOfficialCount / totalRaw) * 100) : 0;

  const validationChecklist: SpmiValidationSummary['validationChecklist'] = [
    {
      step: '1. Kelengkapan Data (Completeness)',
      status: missingActualCount === 0 ? 'PASS' : 'WARNING',
      detail:
        missingActualCount === 0
          ? 'Seluruh rekord memiliki nilai aktual & target lengkap.'
          : `${missingActualCount} rekord belum memiliki nilai aktual (ditampilkan sebagai N/A).`,
    },
    {
      step: '2. Validasi Tipe Data',
      status: invalidTypesOrPeriodCount === 0 ? 'PASS' : 'WARNING',
      detail:
        invalidTypesOrPeriodCount === 0
          ? 'Target, aktual numerik, dan format indikator valid.'
          : `${invalidTypesOrPeriodCount} rekord memiliki tipe/periode tidak lengkap.`,
    },
    {
      step: '3. Deteksi Duplikasi',
      status: duplicateCount === 0 ? 'PASS' : 'WARNING',
      detail:
        duplicateCount === 0
          ? 'Tidak ditemukan duplikasi unit + indikator + periode.'
          : `${duplicateCount} rekord duplikat ditandai & dikecualikan.`,
    },
    {
      step: '4. Kepemilikan Unit Organisasi',
      status: invalidOrgCount === 0 ? 'PASS' : 'WARNING',
      detail:
        invalidOrgCount === 0
          ? 'Semua rekord terpetakan ke Yayasan, SMP, SMA, SMK, atau Islamic Center (Unit Program Yayasan).'
          : `${invalidOrgCount} rekord berasal dari unit di luar cakupan Yayasan Al Hasra.`,
    },
    {
      step: '5. Verifikasi Periode Pelaporan',
      status: invalidTypesOrPeriodCount === 0 ? 'PASS' : 'WARNING',
      detail: 'Seluruh rekord mencantumkan Tahun Akademik, Semester, dan Bulan.',
    },
    {
      step: '6. Ketersediaan Bukti Dukung',
      status: missingEvidenceCount === 0 ? 'PASS' : 'WARNING',
      detail:
        missingEvidenceCount === 0
          ? 'Seluruh rekord memiliki bukti dukung lengkap/sebagian.'
          : `${missingEvidenceCount} rekord belum mengunggah bukti dukung.`,
    },
    {
      step: '7. Gerbang Persetujuan (Approval Gate)',
      status: unverifiedCount === 0 ? 'PASS' : 'WARNING',
      detail:
        unverifiedCount === 0
          ? '100% rekord berstatus Verified.'
          : `${unverifiedCount} rekord berstatus Draft/Pending Verification dikecualikan secara otomatis dari KPI resmi.`,
    },
  ];

  const missingDataImpactNote =
    missingActualCount > 0 || unverifiedCount > 0
      ? `Dampak Informasi Tidak Lengkap: Terdapat ${missingActualCount} rekord bernilai N/A (belum ada realisasi) dan ${unverifiedCount} rekord belum terverifikasi yang dikeluarkan dari agregasi KPI resmi agar tidak membiaskan persentase ketercapaian unit.`
      : 'Seluruh rekord pada cakupan ini lengkap dan terverifikasi penuh.';

  return {
    normalized,
    validation: {
      totalRawRecords: totalRaw,
      verifiedOfficialCount,
      excludedUnverifiedCount: unverifiedCount,
      duplicateCount,
      missingActualCount,
      missingEvidenceCount,
      invalidOrgCount,
      completenessRatePct,
      verifiedCoveragePct,
      validationChecklist,
      missingDataImpactNote,
    },
  };
}

export function extractSpmiRawFromDatasetRows(rows: Record<string, any>[]): SpmiRawRecord[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  // Check whether dataset rows look like SPMI schema
  const sample = rows[0] || {};
  const hasSpmiCols =
    ('Unit_Sekolah_Program' in sample || 'school_unit' in sample) &&
    ('Standar_Mutu' in sample || 'quality_standard' in sample);

  if (!hasSpmiCols) {
    return [];
  }

  return rows.map((r, idx) => ({
    record_id: String(r.ID_Rekord ?? r.record_id ?? `ROW-${idx + 1}`),
    organization: String(r.Organisasi ?? r.organization ?? 'Yayasan Al Hasra'),
    school_unit: String(r.Unit_Sekolah_Program ?? r.school_unit ?? 'Yayasan Al Hasra'),
    unit_type: (r.Klasifikasi_Unit ?? r.unit_type ?? 'School Unit') as AlHasraUnitType,
    program: String(r.Program ?? r.program ?? 'Program Mutu'),
    academic_year: String(r.Tahun_Akademik ?? r.academic_year ?? '2025/2026'),
    semester: (r.Semester ?? r.semester ?? 'Ganjil') as 'Ganjil' | 'Genap',
    month: String(r.Bulan ?? r.month ?? ''),
    quality_standard: String(r.Standar_Mutu ?? r.quality_standard ?? 'Standar Pengelolaan'),
    indicator_code: String(r.Kode_Indikator ?? r.indicator_code ?? `IND-${idx + 1}`),
    indicator_name: String(r.Indikator ?? r.indicator_name ?? 'Indikator Mutu'),
    target_value:
      r.Target === null || r.Target === undefined || r.Target === '' || r.Target === 'N/A'
        ? null
        : Number(r.Target ?? r.target_value),
    actual_value:
      r.Aktual === null || r.Aktual === undefined || r.Aktual === '' || r.Aktual === 'N/A'
        ? null
        : Number(r.Aktual ?? r.actual_value),
    unit_metric: String(r.Satuan ?? r.unit_metric ?? '%'),
    evidence_status: (r.Status_Bukti ?? r.evidence_status ?? 'Tidak Tersedia') as SpmiRawRecord['evidence_status'],
    approval_status: (r.Status_Persetujuan ?? r.approval_status ?? 'Draft') as SpmiRawRecord['approval_status'],
    audit_finding: String(r.Temuan_Audit ?? r.audit_finding ?? '-'),
    finding_severity: (r.Tingkat_Temuan ?? r.finding_severity ?? 'Tidak Ada') as SpmiRawRecord['finding_severity'],
    corrective_action: String(r.Tindakan_Korektif ?? r.corrective_action ?? '-'),
    corrective_action_status: (r.Status_Tindakan_Korektif ?? r.corrective_action_status ?? 'Belum Dimulai') as SpmiRawRecord['corrective_action_status'],
    due_date: String(r.Batas_Waktu ?? r.due_date ?? '-'),
    responsible_party: String(r.Penanggung_Jawab ?? r.responsible_party ?? 'Koordinator SPMI Yayasan'),
    source_table: String(r.Sumber_Tabel ?? r.source_table ?? 'spmi_indicator_achievements'),
  }));
}

export function filterSpmiRecords(
  records: NormalizedSpmiRecord[],
  filters: SpmiFilterState,
  authorizedUnitScope?: string | null
): NormalizedSpmiRecord[] {
  const q = filters.searchQuery.trim().toLowerCase();
  return records.filter(r => {
    if (authorizedUnitScope && authorizedUnitScope !== 'ALL' && r.school_unit !== authorizedUnitScope) {
      return false;
    }
    if (filters.academicYear !== 'ALL' && r.academic_year !== filters.academicYear) return false;
    if (filters.semester !== 'ALL' && r.semester !== filters.semester) return false;
    if (filters.month !== 'ALL' && r.month !== filters.month) return false;
    if (filters.organization !== 'ALL' && r.organization !== filters.organization) return false;
    if (filters.schoolUnit !== 'ALL' && r.school_unit !== filters.schoolUnit) return false;
    if (filters.program !== 'ALL' && r.program !== filters.program) return false;
    if (filters.qualityStandard !== 'ALL' && r.quality_standard !== filters.qualityStandard) return false;
    if (filters.indicator !== 'ALL' && r.indicator_name !== filters.indicator) return false;
    if (filters.achievementStatus !== 'ALL' && r.achievement_status !== filters.achievementStatus) return false;
    if (
      filters.correctiveActionStatus !== 'ALL' &&
      r.corrective_action_status !== filters.correctiveActionStatus
    ) {
      return false;
    }
    if (q) {
      const hay = `${r.record_id} ${r.school_unit} ${r.program} ${r.quality_standard} ${r.indicator_code} ${r.indicator_name} ${r.audit_finding} ${r.responsible_party}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function computeSpmiAnalytics(
  rawSourceRecords: SpmiRawRecord[] = AL_HASRA_SPMI_RECORDS,
  filters: SpmiFilterState = INITIAL_SPMI_FILTERS,
  authorizedUnitScope: string | null = null
): SpmiAnalyticsResult {
  const { normalized } = validateAndNormalizeSpmiRecords(rawSourceRecords);

  const uniqueSorted = (vals: string[]) => Array.from(new Set(vals.filter(Boolean))).sort();

  const filterOptions = {
    academicYears: uniqueSorted(normalized.map(r => r.academic_year)),
    semesters: uniqueSorted(normalized.map(r => r.semester)),
    months: uniqueSorted(normalized.map(r => r.month)),
    organizations: uniqueSorted(normalized.map(r => r.organization)),
    schoolUnits: AL_HASRA_ORGANIZATIONS.map(u => u.name).filter(name =>
      normalized.some(r => r.school_unit === name)
    ),
    programs: uniqueSorted(normalized.map(r => r.program)),
    qualityStandards: uniqueSorted(normalized.map(r => r.quality_standard)),
    indicators: uniqueSorted(normalized.map(r => r.indicator_name)),
    achievementStatuses: ['Melampaui Target', 'Tercapai', 'Belum Tercapai', 'N/A'],
    correctiveActionStatuses: uniqueSorted(normalized.map(r => r.corrective_action_status)),
  };

  // Apply consistent filter across ALL KPIs, charts, tables, and AI summaries
  const scopedNormalized = filterSpmiRecords(normalized, filters, authorizedUnitScope);
  const { validation } = validateAndNormalizeSpmiRecords(scopedNormalized);

  // CRITICAL RULE: Unverified, duplicate, or invalid-org records NEVER enter official KPI math
  const verifiedRecords = scopedNormalized.filter(
    r => r.is_verified && !r.is_duplicate && r.is_valid_unit
  );
  const excludedRecords = scopedNormalized.filter(
    r => !(r.is_verified && !r.is_duplicate && r.is_valid_unit)
  );

  // KPI calculations strictly from verifiedRecords
  const measurableRecords = verifiedRecords.filter(r => r.achievement_pct !== null);
  const overallAchievementPct =
    measurableRecords.length > 0
      ? round2(measurableRecords.reduce((s, r) => s + (r.achievement_pct || 0), 0) / measurableRecords.length)
      : null;

  const avgTarget =
    measurableRecords.length > 0
      ? round2(measurableRecords.reduce((s, r) => s + (r.target_value || 0), 0) / measurableRecords.length)
      : null;

  const avgActual =
    measurableRecords.length > 0
      ? round2(measurableRecords.reduce((s, r) => s + (r.actual_value || 0), 0) / measurableRecords.length)
      : null;

  const evidenceCompleteCount = verifiedRecords.filter(r => r.evidence_status === 'Lengkap').length;
  const evidenceCompletionPct =
    verifiedRecords.length > 0 ? round2((evidenceCompleteCount / verifiedRecords.length) * 100) : null;

  const findingsList = verifiedRecords.filter(r => r.finding_severity !== 'Tidak Ada');
  const majorFindingsCount = verifiedRecords.filter(r => r.finding_severity === 'Mayor').length;

  const actionableList = verifiedRecords.filter(r => r.corrective_action_status !== 'Tidak Perlu');
  const closedActionsCount = actionableList.filter(r => r.corrective_action_status === 'Selesai').length;
  const overdueActionsCount = actionableList.filter(
    r => r.corrective_action_status === 'Terlambat (Overdue)'
  ).length;
  const correctiveActionCompletionPct =
    actionableList.length > 0 ? round2((closedActionsCount / actionableList.length) * 100) : null;

  const missingRecordsCount = scopedNormalized.filter(r => r.actual_value === null).length;

  // Unit Comparison (preserving explicit distinction of Foundation vs School Unit vs Program Unit)
  const unitComparisons: UnitComparisonRow[] = AL_HASRA_ORGANIZATIONS.map(org => {
    const unitAll = scopedNormalized.filter(r => r.school_unit === org.name);
    const unitVer = verifiedRecords.filter(r => r.school_unit === org.name);
    const unitExcl = excludedRecords.filter(r => r.school_unit === org.name);
    const unitMeasurable = unitVer.filter(r => r.achievement_pct !== null);
    const ach =
      unitMeasurable.length > 0
        ? round2(unitMeasurable.reduce((s, r) => s + (r.achievement_pct || 0), 0) / unitMeasurable.length)
        : null;
    const tAvg =
      unitMeasurable.length > 0
        ? round2(unitMeasurable.reduce((s, r) => s + (r.target_value || 0), 0) / unitMeasurable.length)
        : null;
    const aAvg =
      unitMeasurable.length > 0
        ? round2(unitMeasurable.reduce((s, r) => s + (r.actual_value || 0), 0) / unitMeasurable.length)
        : null;
    const evPct =
      unitVer.length > 0
        ? round2((unitVer.filter(r => r.evidence_status === 'Lengkap').length / unitVer.length) * 100)
        : null;
    const unitActions = unitVer.filter(r => r.corrective_action_status !== 'Tidak Perlu');
    const unitActionPct =
      unitActions.length > 0
        ? round2((unitActions.filter(r => r.corrective_action_status === 'Selesai').length / unitActions.length) * 100)
        : null;

    return {
      unitName: org.name,
      shortName: org.shortName,
      unitType: org.unitType,
      classificationLabel:
        org.unitType === 'Program Unit'
          ? 'Program Unit (Di Bawah Yayasan)'
          : org.unitType === 'Foundation'
          ? 'Koordinator Yayasan'
          : 'Unit Sekolah',
      verifiedCount: unitVer.length,
      excludedUnverifiedCount: unitExcl.length,
      avgTarget: tAvg,
      avgActual: aAvg,
      achievementPct: ach,
      evidenceCompletePct: evPct,
      auditFindings: unitVer.filter(r => r.finding_severity !== 'Tidak Ada').length,
      overdueActions: unitVer.filter(r => r.corrective_action_status === 'Terlambat (Overdue)').length,
      actionClosurePct: unitActionPct,
    };
  }).filter(u =>
    filters.schoolUnit === 'ALL' && (!authorizedUnitScope || authorizedUnitScope === 'ALL')
      ? true
      : u.verifiedCount > 0 || u.excludedUnverifiedCount > 0
  );

  // Standard Comparisons
  const standardsList = uniqueSorted(verifiedRecords.map(r => r.quality_standard));
  const standardComparisons: StandardComparisonRow[] = standardsList.map(std => {
    const stdRows = verifiedRecords.filter(r => r.quality_standard === std);
    const mRows = stdRows.filter(r => r.achievement_pct !== null);
    const ach =
      mRows.length > 0
        ? round2(mRows.reduce((s, r) => s + (r.achievement_pct || 0), 0) / mRows.length)
        : null;
    const avgT =
      mRows.length > 0 ? round2(mRows.reduce((s, r) => s + (r.target_value || 0), 0) / mRows.length) : null;
    const avgA =
      mRows.length > 0 ? round2(mRows.reduce((s, r) => s + (r.actual_value || 0), 0) / mRows.length) : null;
    const evPct =
      stdRows.length > 0
        ? round2((stdRows.filter(r => r.evidence_status === 'Lengkap').length / stdRows.length) * 100)
        : null;
    return {
      standard: std,
      verifiedCount: stdRows.length,
      avgTarget: avgT,
      avgActual: avgA,
      achievementPct: ach,
      gap: avgA !== null && avgT !== null ? round2(avgA - avgT) : null,
      evidenceCompletePct: evPct,
    };
  });

  // Status distribution (Pie/Donut)
  const statuses: ('Melampaui Target' | 'Tercapai' | 'Belum Tercapai' | 'N/A')[] = [
    'Melampaui Target',
    'Tercapai',
    'Belum Tercapai',
    'N/A',
  ];
  const statusDistribution = statuses
    .map(st => {
      const cnt = verifiedRecords.filter(r => r.achievement_status === st).length;
      return {
        name: st,
        value: cnt,
        pct: verifiedRecords.length > 0 ? round2((cnt / verifiedRecords.length) * 100) : 0,
      };
    })
    .filter(s => s.value > 0);

  // Stacked Bar: Evidence & Corrective Action by Unit
  const evidenceStackedByUnit = unitComparisons.map(u => {
    const rows = verifiedRecords.filter(r => r.school_unit === u.unitName);
    return {
      unit: u.shortName,
      Lengkap: rows.filter(r => r.evidence_status === 'Lengkap').length,
      Sebagian: rows.filter(r => r.evidence_status === 'Sebagian').length,
      'Tidak Tersedia': rows.filter(r => r.evidence_status === 'Tidak Tersedia').length,
    };
  });

  const correctiveActionStackedByUnit = unitComparisons.map(u => {
    const rows = verifiedRecords.filter(r => r.school_unit === u.unitName);
    return {
      unit: u.shortName,
      Selesai: rows.filter(r => r.corrective_action_status === 'Selesai').length,
      'Dalam Proses': rows.filter(r => r.corrective_action_status === 'Dalam Proses').length,
      'Terlambat (Overdue)': rows.filter(r => r.corrective_action_status === 'Terlambat (Overdue)').length,
      'Belum Dimulai': rows.filter(r => r.corrective_action_status === 'Belum Dimulai').length,
    };
  });

  // Radar Chart by Quality Standard across Units
  const radarByStandard = standardComparisons.map(std => {
    const entry: { standard: string; [key: string]: string | number } = {
      standard: std.standard.replace('Standar ', '').replace('Program ', ''),
    };
    for (const org of AL_HASRA_ORGANIZATIONS) {
      const m = verifiedRecords.filter(
        r => r.quality_standard === std.standard && r.school_unit === org.name && r.achievement_pct !== null
      );
      entry[org.shortName] =
        m.length > 0 ? round2(m.reduce((s, r) => s + (r.achievement_pct || 0), 0) / m.length) : 0;
    }
    return entry;
  });

  // Heatmap Matrix: Unit x Standard
  const heatUnits = unitComparisons.map(u => u.unitName);
  const heatStandards = standardsList;
  const cells: HeatmapCell[] = [];
  for (const unit of heatUnits) {
    for (const std of heatStandards) {
      const matching = verifiedRecords.filter(r => r.school_unit === unit && r.quality_standard === std);
      const meas = matching.filter(r => r.achievement_pct !== null);
      const pct =
        meas.length > 0
          ? round2(meas.reduce((s, r) => s + (r.achievement_pct || 0), 0) / meas.length)
          : null;
      cells.push({
        unit,
        standard: std,
        achievementPct: pct,
        verifiedCount: matching.length,
      });
    }
  }

  // Historical Trend Chart & Predictive Eligibility Check
  const monthsSorted = uniqueSorted(measurableRecords.map(r => r.month));
  const historicalTrend: TrendPoint[] = monthsSorted.map(m => {
    const mRows = measurableRecords.filter(r => r.month === m);
    return {
      month: m,
      achievementPct: round2(mRows.reduce((s, r) => s + (r.achievement_pct || 0), 0) / mRows.length),
      avgActual: round2(mRows.reduce((s, r) => s + (r.actual_value || 0), 0) / mRows.length),
      avgTarget: round2(mRows.reduce((s, r) => s + (r.target_value || 0), 0) / mRows.length),
      verifiedCount: mRows.length,
    };
  });

  let predictiveAssessment: SpmiAnalyticsResult['predictiveAssessment'];
  if (historicalTrend.length >= 4) {
    const n = historicalTrend.length;
    const xs = historicalTrend.map((_, i) => i);
    const ys = historicalTrend.map(p => p.achievementPct);
    const meanX = xs.reduce((a, b) => a + b, 0) / n;
    const meanY = ys.reduce((a, b) => a + b, 0) / n;
    const num = xs.reduce((s, x, i) => s + (x - meanX) * (ys[i] - meanY), 0);
    const den = xs.reduce((s, x) => s + Math.pow(x - meanX, 2), 0);
    const slope = den > 0 ? round2(num / den) : 0;
    const projectedNext = round2(Math.max(0, Math.min(120, meanY + slope * (n - meanX))));

    predictiveAssessment = {
      available: true,
      historicalPeriodCount: n,
      projectedNextMonthPct: projectedNext,
      slopePerPeriod: slope,
      explanation: `Prediksi linier dihitung dari ${n} periode historis terverifikasi (${monthsSorted[0]} s/d ${monthsSorted[n - 1]}). Perubahan tren rata-rata ${slope >= 0 ? '+' : ''}${slope}% per periode (bersifat estimasi statistik, bukan capaian aktual).`,
    };
  } else {
    predictiveAssessment = {
      available: false,
      historicalPeriodCount: historicalTrend.length,
      projectedNextMonthPct: null,
      slopePerPeriod: null,
      explanation: `Analitik prediktif tidak dijalankan karena jumlah periode historis terverifikasi (${historicalTrend.length}) berada di bawah ambang minimum 4 periode.`,
    };
  }

  // Diagnostic Analytics
  const measuredUnits = unitComparisons.filter(u => u.achievementPct !== null);
  const lowestUnit =
    measuredUnits.length > 0
      ? [...measuredUnits].sort((a, b) => (a.achievementPct || 999) - (b.achievementPct || 999))[0]
      : null;

  const measuredStandards = standardComparisons.filter(s => s.achievementPct !== null);
  const lowestStandard =
    measuredStandards.length > 0
      ? [...measuredStandards].sort((a, b) => (a.achievementPct || 999) - (b.achievementPct || 999))[0]
      : null;

  const gaps = verifiedRecords
    .filter(r => r.achievement_pct === null || r.achievement_pct < 95)
    .sort((a, b) => (a.achievement_pct ?? -1) - (b.achievement_pct ?? -1))
    .map(r => {
      let hypothesis = 'Pelaksanaan indikator belum mencapai standar target yang ditetapkan.';
      if (r.actual_value === null) {
        hypothesis = 'Data realisasi unit belum ditutup atau belum diinput (N/A), menghambat evaluasi capaian penuh.';
      } else if (r.evidence_status !== 'Lengkap' && r.corrective_action_status === 'Terlambat (Overdue)') {
        hypothesis =
          'Kesenjangan berkorelasi dengan kelengkapan bukti yang belum memadai serta keterlambatan penyelesaian tindakan korektif sebelumnya.';
      } else if (r.evidence_status !== 'Lengkap') {
        hypothesis = 'Kelengkapan bukti fisik/digital yang masih parsial mengindikasikan dokumentasi kendali mutu belum berjalan konsisten.';
      } else if (r.corrective_action_status === 'Terlambat (Overdue)') {
        hypothesis = 'Tindak lanjut perbaikan (RTL) melewati batas waktu sehingga masalah operasional berulang.';
      }
      return {
        unit: r.school_unit,
        indicatorCode: r.indicator_code,
        indicatorName: r.indicator_name,
        target: r.target_value || 0,
        actual: r.actual_value,
        achievementPct: r.achievement_pct,
        gap: r.gap_value,
        possibleRootCauseHypothesis: hypothesis,
      };
    });

  // Risk Analytics
  const risks: SpmiRiskItem[] = [];
  for (const r of verifiedRecords) {
    if (
      r.corrective_action_status === 'Terlambat (Overdue)' ||
      r.finding_severity === 'Mayor' ||
      (r.achievement_pct !== null && r.achievement_pct < 85) ||
      r.evidence_status === 'Tidak Tersedia'
    ) {
      let severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' = 'MEDIUM';
      if (
        (r.finding_severity === 'Mayor' && r.corrective_action_status === 'Terlambat (Overdue)') ||
        (r.achievement_pct !== null && r.achievement_pct < 83)
      ) {
        severity = 'CRITICAL';
      } else if (
        r.corrective_action_status === 'Terlambat (Overdue)' ||
        r.evidence_status === 'Tidak Tersedia' ||
        r.finding_severity === 'Mayor'
      ) {
        severity = 'HIGH';
      }
      risks.push({
        id: `RSK-${r.record_id}`,
        severity,
        unit: r.school_unit,
        indicatorCode: r.indicator_code,
        indicatorName: r.indicator_name,
        issue: r.audit_finding,
        evidenceStatus: r.evidence_status,
        correctiveActionStatus: r.corrective_action_status,
        dueDate: r.due_date,
        responsibleParty: r.responsible_party,
      });
    }
  }
  risks.sort((a, b) => {
    const order = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
    return order[a.severity] - order[b.severity];
  });

  // Prescriptive Recommendations (Evidence-based, Measurable, Time-bound, Assigned, Advisory notice)
  const recommendations: SpmiRecommendationItem[] = [];
  const criticalOrHighRisks = risks.slice(0, 5);
  criticalOrHighRisks.forEach((rk, i) => {
    const matchRec = verifiedRecords.find(r => r.record_id === rk.id.replace('RSK-', ''));
    if (!matchRec) return;
    recommendations.push({
      id: `REC-${i + 1}`,
      priority: rk.severity,
      unit: matchRec.school_unit,
      problemSummary: `${matchRec.indicator_code}: Capaian ${formatSpmiNumber(matchRec.achievement_pct, '%')} (Target ${formatSpmiNumber(matchRec.target_value, matchRec.unit_metric)}, Aktual ${formatSpmiNumber(matchRec.actual_value, matchRec.unit_metric)}) · Bukti: ${matchRec.evidence_status}`,
      action: matchRec.corrective_action,
      targetMetric: `Mencapai >= 95% target (${formatSpmiNumber(matchRec.target_value, matchRec.unit_metric)}) & Bukti Lengkap 100%`,
      timeframe: `Maksimal 14 hari kerja (batas RTL: ${matchRec.due_date})`,
      responsibleParty: matchRec.responsible_party,
      evidenceBasis: `Rekord ${matchRec.record_id} (${matchRec.source_table}) · Temuan ${matchRec.finding_severity}`,
      advisoryNotice:
        'Rekomendasi penasihat AI — memerlukan verifikasi dan persetujuan pejabat berwenang Yayasan Al Hasra.',
    });
  });

  if (validation.excludedUnverifiedCount > 0) {
    recommendations.push({
      id: `REC-${recommendations.length + 1}`,
      priority: 'MEDIUM',
      unit: 'Yayasan Al Hasra (Koordinator SPMI)',
      problemSummary: `${validation.excludedUnverifiedCount} rekord berstatus Draft/Pending Verification belum masuk kalkulasi resmi`,
      action: 'Lakukan verifikasi berjenjang bersama Tim Audit Mutu Internal atas rekord tertunda agar cakupan data resmi mencapai 100%.',
      targetMetric: 'Verifikasi 100% rekord tertunda sebelum tutup siklus pelaporan bulanan',
      timeframe: 'Dalam 7 hari kerja',
      responsibleParty: 'Koordinator SPMI Yayasan & Tim Audit Mutu Internal',
      evidenceBasis: `Gerbang Validasi Approval Status (${validation.excludedUnverifiedCount}/${validation.totalRawRecords} rekord tertunda)`,
      advisoryNotice:
        'Rekomendasi penasihat AI — memerlukan persetujuan Koordinator SPMI Yayasan.',
    });
  }

  const periodParts: string[] = [];
  if (filters.academicYear !== 'ALL') periodParts.push(`TA ${filters.academicYear}`);
  if (filters.semester !== 'ALL') periodParts.push(`Semester ${filters.semester}`);
  if (filters.month !== 'ALL') periodParts.push(`Bulan ${filters.month}`);
  const reportingPeriodLabel =
    periodParts.length > 0
      ? periodParts.join(' · ')
      : filterOptions.months.length > 0
      ? `${filterOptions.months[0]} s/d ${filterOptions.months[filterOptions.months.length - 1]} (${filterOptions.academicYears.join(', ')})`
      : 'Periode Belum Ditentukan';

  const organizationalScopeLabel =
    authorizedUnitScope && authorizedUnitScope !== 'ALL'
      ? authorizedUnitScope
      : filters.schoolUnit !== 'ALL'
      ? `${filters.schoolUnit}${filters.schoolUnit === 'Islamic Center Al Hasra' ? ' (Unit Program di Bawah Yayasan)' : ''}`
      : 'Yayasan Al Hasra + 3 Unit Sekolah (SMP, SMA, SMK) + 1 Unit Program (Islamic Center Al Hasra)';

  const analysisTimestamp = new Date().toISOString();

  // Build Mandatory 12-Section Analytical Response Markdown
  const narrative12SectionsMarkdown = `### 1. Judul Analisis
Evaluasi Terpadu Penjaminan Mutu Internal (SPMI) Al Hasra Digital

### 2. Periode Pelaporan
${reportingPeriodLabel}

### 3. Cakupan Data
- **Cakupan Organisasi:** ${organizationalScopeLabel}
- **Catatan Struktur:** Islamic Center Al Hasra diklasifikasikan sebagai **Unit Program di bawah Yayasan Al Hasra**, bukan sekolah mandiri.
- **Rekord Tervalidasi Resmi:** ${verifiedRecords.length} rekord *Verified* dari total ${scopedNormalized.length} rekord (${excludedRecords.length} rekord *Draft/Pending* dikecualikan dari KPI resmi).

### 4. Ringkasan Eksekutif
Secara empiris (berdasarkan ${measurableRecords.length} rekord *Verified* yang memiliki nilai aktual), rata-rata capaian indikator mutu Yayasan Al Hasra berada pada **${formatSpmiNumber(overallAchievementPct, '%')}** dengan kelengkapan bukti dukung **${formatSpmiNumber(evidenceCompletionPct, '%')}** dan penyelesaian tindakan korektif (RTL) **${formatSpmiNumber(correctiveActionCompletionPct, '%')}**. Terdapat **${overdueActionsCount} tindakan korektif terlambat (overdue)** dan **${missingRecordsCount} rekord bernilai N/A** yang wajib ditindaklanjuti.

### 5. Temuan Kunci (Fakta Terukur)
${unitComparisons
  .map(
    u =>
      `- **${u.unitName}** (${u.classificationLabel}): Capaian **${formatSpmiNumber(u.achievementPct, '%')}** · Bukti Lengkap **${formatSpmiNumber(u.evidenceCompletePct, '%')}** · Temuan Audit: **${u.auditFindings}** · Overdue: **${u.overdueActions}** (${u.verifiedCount} rekord terverifikasi).`
  )
  .join('\n')}

### 6. Kesenjangan Kinerja
${
  gaps.length > 0
    ? gaps
        .slice(0, 5)
        .map(
          g =>
            `- **${g.unit} (${g.indicatorCode})** — ${g.indicatorName}: Target **${formatSpmiNumber(g.target)}**, Aktual **${formatSpmiNumber(g.actual)}**, Capaian **${formatSpmiNumber(g.achievementPct, '%')}** (Gap: ${formatSpmiNumber(g.gap)}).`
        )
        .join('\n')
    : 'Tidak ada indikator terverifikasi yang berada di bawah ambang batas 95% pada filter aktif.'
}

### 7. Potensi Akar Masalah (Interpretasi & Hipotesis Diagnostik)
- **Interpretasi:** ${lowestUnit ? `Unit dengan rata-rata capaian terendah pada filter aktif adalah **${lowestUnit.unitName}** (${formatSpmiNumber(lowestUnit.achievementPct, '%')}), sementara standar terlemah adalah **${lowestStandard?.standard || 'N/A'}** (${formatSpmiNumber(lowestStandard?.achievementPct, '%')}).` : 'Belum ada cukup data terverifikasi untuk pemeringkatan kesenjangan unit.'}
- **Hipotesis Diagnostik:** ${gaps[0]?.possibleRootCauseHypothesis || 'Tidak teridentifikasi faktor penghambat signifikan pada filter aktif.'}
- **Dampak Data Tidak Lengkap:** ${validation.missingDataImpactNote}

### 8. Penilaian Risiko & Prediksi
- **Risiko Operasional & Mutu:** Teridentifikasi **${risks.filter(r => r.severity === 'CRITICAL').length} risiko CRITICAL** dan **${risks.filter(r => r.severity === 'HIGH').length} risiko HIGH**, terutama dipicu oleh temuan audit mayor, bukti dukung belum lengkap, dan RTL overdue.
- **Analitik Prediktif (Estimasi Statistik):** ${predictiveAssessment.explanation}

### 9. Rekomendasi Tindakan Korektif
*(Seluruh rekomendasi AI bersifat penasihat dan memerlukan persetujuan pejabat berwenang Yayasan Al Hasra)*
${recommendations
  .map(
    (rec, idx) =>
      `${idx + 1}. **[${rec.priority}] ${rec.unit}**: ${rec.action} | Target Terukur: ${rec.targetMetric} | Tenggat: ${rec.timeframe}.`
  )
  .join('\n')}

### 10. Pihak Penanggung Jawab yang Disarankan
${Array.from(new Set(recommendations.map(r => `- **${r.responsibleParty}** (${r.unit})`))).join('\n') || '- Koordinator SPMI Yayasan Al Hasra'}

### 11. Sumber Data
- Tabel Terverifikasi: \`spmi_indicator_achievements\`, \`spmi_audit_findings\` (Al Hasra SPMI Digital Verified Institutional Dataset & Sinkronisasi Supabase RLS).
- Rekord referensi: ${verifiedRecords.slice(0, 8).map(r => r.record_id).join(', ') || 'N/A'}.

### 12. Timestamp Analisis
${analysisTimestamp}`;

  return {
    reportingPeriodLabel,
    organizationalScopeLabel,
    analysisTimestamp,
    validation,
    kpis: {
      overallAchievementPct,
      avgTarget,
      avgActual,
      evidenceCompletionPct,
      auditFindingsCount: findingsList.length,
      majorFindingsCount,
      correctiveActionCompletionPct,
      overdueActionsCount,
      verifiedRecordsCount: verifiedRecords.length,
      excludedUnverifiedCount: excludedRecords.length,
      missingRecordsCount,
    },
    verifiedRecords,
    excludedRecords,
    unitComparisons,
    standardComparisons,
    statusDistribution,
    evidenceStackedByUnit,
    correctiveActionStackedByUnit,
    radarByStandard,
    heatmapMatrix: {
      units: heatUnits,
      standards: heatStandards,
      cells,
    },
    historicalTrend,
    predictiveAssessment,
    diagnosticFindings: {
      lowestUnit,
      lowestStandard,
      gaps,
    },
    risks,
    recommendations,
    filterOptions,
    narrative12SectionsMarkdown,
  };
}
