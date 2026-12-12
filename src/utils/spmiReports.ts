import {
  formatSpmiNumber,
  SpmiAnalyticsResult,
} from './spmiAnalytics';

export const SPMI_REPORT_TYPES = [
  'Laporan Mutu Bulanan',
  'Evaluasi Mutu Semester',
  'Laporan Mutu Tahunan',
  'Ringkasan Eksekutif Yayasan',
  'Laporan Audit Mutu Internal',
  'Laporan Tindakan Korektif (RTL)',
  'Laporan Perbandingan Antar-Unit',
  'Laporan Rekomendasi Manajemen',
] as const;

export type SpmiReportType = (typeof SPMI_REPORT_TYPES)[number];

export interface SpmiReportTemplateMeta {
  type: SpmiReportType;
  subtitle: string;
  audience: string;
  cadence: string;
}

export const SPMI_REPORT_TEMPLATES: SpmiReportTemplateMeta[] = [
  {
    type: 'Laporan Mutu Bulanan',
    subtitle: 'Rekap capaian bulanan indikator mutu, kelengkapan bukti dukung, dan pemantauan RTL aktif.',
    audience: 'Koordinator SPMI & Kepala Unit',
    cadence: 'Bulanan',
  },
  {
    type: 'Evaluasi Mutu Semester',
    subtitle: 'Analisis evaluasi tengah/akhir semester Ganjil & Genap per standar mutu dan kesenjangan indikator.',
    audience: 'Pimpinan Sekolah & Tim Mutu',
    cadence: 'Per Semester',
  },
  {
    type: 'Laporan Mutu Tahunan',
    subtitle: 'Tren historis lintas periode Tahun Akademik, pencapaian standar tahunan, dan kesiapan akreditasi.',
    audience: 'Pengurus Yayasan Al Hasra',
    cadence: 'Tahunan',
  },
  {
    type: 'Ringkasan Eksekutif Yayasan',
    subtitle: 'Ikhtisar strategis tingkat Yayasan mencakup SMP, SMA, SMK, dan Islamic Center (Unit Program Yayasan).',
    audience: 'Ketua & Pembina Yayasan Al Hasra',
    cadence: 'Eksekutif',
  },
  {
    type: 'Laporan Audit Mutu Internal',
    subtitle: 'Daftar temuan audit mayor/minor terverifikasi, status verifikasi bukti, dan rekord tertunda.',
    audience: 'Tim Auditor Mutu Internal',
    cadence: 'Siklus Audit',
  },
  {
    type: 'Laporan Tindakan Korektif (RTL)',
    subtitle: 'Pelacakan status penyelesaian RTL (Selesai, Dalam Proses, Terlambat/Overdue, Belum Dimulai).',
    audience: 'Penanggung Jawab Unit & Audit',
    cadence: 'Mingguan / Bulanan',
  },
  {
    type: 'Laporan Perbandingan Antar-Unit',
    subtitle: 'Benchmark objektif antar unit Yayasan, SMP, SMA, SMK, dan Unit Program Islamic Center Al Hasra.',
    audience: 'Koordinator SPMI Yayasan',
    cadence: 'Komparatif',
  },
  {
    type: 'Laporan Rekomendasi Manajemen',
    subtitle: 'Paket rekomendasi korektif terukur berbatas waktu beserta target metrik dan usulan penanggung jawab.',
    audience: 'Rapat Tinjauan Manajemen',
    cadence: 'Tinjauan Manajemen',
  },
];

export interface StructuredReportSection {
  number: string;
  title: string;
  content: string;
}

export interface BuiltSpmiReport {
  reportType: SpmiReportType;
  documentTitle: string;
  reportingPeriod: string;
  organizationalScope: string;
  dataSources: string;
  sections: StructuredReportSection[];
  markdown: string;
}

export function buildSpmiOfficialReport(
  reportType: string,
  analytics: SpmiAnalyticsResult
): BuiltSpmiReport {
  const safeType: SpmiReportType = (SPMI_REPORT_TYPES as readonly string[]).includes(reportType)
    ? (reportType as SpmiReportType)
    : 'Ringkasan Eksekutif Yayasan';

  const { kpis, validation, unitComparisons, standardComparisons, diagnosticFindings, risks, recommendations, predictiveAssessment } = analytics;

  const baseHeader = [
    `Periode Pelaporan: ${analytics.reportingPeriodLabel}`,
    `Cakupan Organisasi: ${analytics.organizationalScopeLabel}`,
    `Klasifikasi Struktur: Islamic Center Al Hasra merupakan Unit Program di bawah Yayasan Al Hasra (bukan sekolah mandiri).`,
    `Sumber Data Resmi: Tabel spmi_indicator_achievements & spmi_audit_findings (${kpis.verifiedRecordsCount} rekord Verified dihitung; ${kpis.excludedUnverifiedCount} rekord Draft/Pending dikecualikan).`,
  ].join('\n');

  const unitSummaryLines = unitComparisons
    .map(
      u =>
        `- **${u.unitName}** (${u.classificationLabel}): Capaian **${formatSpmiNumber(u.achievementPct, '%')}** · Bukti Lengkap **${formatSpmiNumber(u.evidenceCompletePct, '%')}** · Temuan Audit: **${u.auditFindings}** · RTL Overdue: **${u.overdueActions}** (${u.verifiedCount} rekord Verified).`
    )
    .join('\n');

  const standardSummaryLines = standardComparisons
    .map(
      s =>
        `- **${s.standard}**: Rata-rata Capaian **${formatSpmiNumber(s.achievementPct, '%')}** (Aktual ${formatSpmiNumber(s.avgActual)} vs Target ${formatSpmiNumber(s.avgTarget)}) · Kelengkapan Bukti **${formatSpmiNumber(s.evidenceCompletePct, '%')}**.`
    )
    .join('\n');

  const gapLines =
    diagnosticFindings.gaps.length > 0
      ? diagnosticFindings.gaps
          .slice(0, 6)
          .map(
            g =>
              `- **${g.unit} (${g.indicatorCode})** — ${g.indicatorName}: Capaian **${formatSpmiNumber(g.achievementPct, '%')}** (Target ${formatSpmiNumber(g.target)}, Aktual ${formatSpmiNumber(g.actual)}, Gap ${formatSpmiNumber(g.gap)}). *Hipotesis akar masalah:* ${g.possibleRootCauseHypothesis}`
          )
          .join('\n')
      : 'Tidak ditemukan indikator terverifikasi di bawah ambang 95% pada cakupan aktif.';

  const riskLines =
    risks.length > 0
      ? risks
          .slice(0, 8)
          .map(
            r =>
              `- **[${r.severity}] ${r.unit} (${r.indicatorCode})**: ${r.issue} · Bukti: ${r.evidenceStatus} · Status RTL: **${r.correctiveActionStatus}** (Tenggat: ${r.dueDate}, PJ: ${r.responsibleParty}).`
          )
          .join('\n')
      : 'Tidak terdapat temuan risiko terbuka atau RTL overdue pada filter aktif.';

  const recLines =
    recommendations.length > 0
      ? recommendations
          .map(
            (rec, i) =>
              `${i + 1}. **[${rec.priority}] ${rec.unit}** — ${rec.action}\n   - *Target Terukur:* ${rec.targetMetric}\n   - *Batas Waktu:* ${rec.timeframe}\n   - *Usulan Penanggung Jawab:* ${rec.responsibleParty}\n   - *Dasar Bukti:* ${rec.evidenceBasis}`
          )
          .join('\n')
      : 'Pertahankan pemantauan rutin dan kelengkapan bukti dukung pada seluruh unit.';

  const missingSection = `- **Rekord Nilai Aktual N/A:** ${kpis.missingRecordsCount} rekord.\n- **Rekord Bukti Tidak/Sebagian Lengkap:** ${validation.missingEvidenceCount} rekord.\n- **Catatan Dampak Data:** ${validation.missingDataImpactNote}`;

  const advisoryNote =
    'Catatan Tata Kelola: Seluruh rekomendasi pada laporan ini disusun berdasarkan data terverifikasi sebagai bahan penasihat dan memerlukan peninjauan serta persetujuan pejabat berwenang Yayasan Al Hasra sebelum dieksekusi.';

  let focusTitle: string = safeType;
  let focusHighlights = '';

  switch (safeType) {
    case 'Laporan Mutu Bulanan':
      focusTitle = 'Rekapitulasi Capaian & Kelengkapan Bukti Mutu Bulanan';
      focusHighlights = `Pada periode **${analytics.reportingPeriodLabel}**, capaian rata-rata terverifikasi tercatat **${formatSpmiNumber(kpis.overallAchievementPct, '%')}** dengan tingkat kelengkapan bukti **${formatSpmiNumber(kpis.evidenceCompletionPct, '%')}** dan penyelesaian RTL **${formatSpmiNumber(kpis.correctiveActionCompletionPct, '%')}**. Terdapat **${kpis.excludedUnverifiedCount} rekord Draft/Pending** yang masih menunggu pengesahan agar dapat masuk ke siklus resmi berikutnya.`;
      break;
    case 'Evaluasi Mutu Semester':
      focusTitle = 'Evaluasi Capaian Standar Mutu & Kesenjangan Kinerja Semester';
      focusHighlights = `Evaluasi semester menunjukkan standar terlemah saat ini berada pada **${diagnosticFindings.lowestStandard?.standard || 'N/A'}** (${formatSpmiNumber(diagnosticFindings.lowestStandard?.achievementPct, '%')}), sedangkan unit dengan capaian terendah adalah **${diagnosticFindings.lowestUnit?.unitName || 'N/A'}** (${formatSpmiNumber(diagnosticFindings.lowestUnit?.achievementPct, '%')}).`;
      break;
    case 'Laporan Mutu Tahunan':
      focusTitle = 'Konsolidasi Capaian Mutu Tahunan & Proyeksi Tren Historis';
      focusHighlights = `Berdasarkan **${predictiveAssessment.historicalPeriodCount} periode historis terverifikasi**, tren mutu Yayasan berada pada capaian rata-rata **${formatSpmiNumber(kpis.overallAchievementPct, '%')}**. **Estimasi Prediktif:** ${predictiveAssessment.explanation}`;
      break;
    case 'Ringkasan Eksekutif Yayasan':
      focusTitle = 'Ikhtisar Strategis Penjaminan Mutu Internal Yayasan Al Hasra';
      focusHighlights = `Secara keseluruhan dari **${kpis.verifiedRecordsCount} rekord Verified**, rata-rata capaian indikator mutu Yayasan Al Hasra adalah **${formatSpmiNumber(kpis.overallAchievementPct, '%')}**, kelengkapan bukti **${formatSpmiNumber(kpis.evidenceCompletionPct, '%')}**, dengan **${kpis.majorFindingsCount} temuan audit mayor** dan **${kpis.overdueActionsCount} RTL terlambat (overdue)**. Islamic Center Al Hasra dilaporkan secara konsisten sebagai **Unit Program di bawah Yayasan Al Hasra**.`;
      break;
    case 'Laporan Audit Mutu Internal':
      focusTitle = 'Rekapitulasi Temuan Audit Mutu Internal (AMI) & Validasi Bukti';
      focusHighlights = `Audit Mutu Internal mengidentifikasi **${kpis.auditFindingsCount} temuan terbuka** (**${kpis.majorFindingsCount} temuan Mayor**). Sebanyak **${kpis.excludedUnverifiedCount} rekord Draft/Pending** dikecualikan oleh Gerbang Validasi 7-Tahap karena belum disahkan.`;
      break;
    case 'Laporan Tindakan Korektif (RTL)':
      focusTitle = 'Monitoring Rencana Tindak Lanjut (RTL) & Tindakan Korektif Overdue';
      focusHighlights = `Tingkat penyelesaian RTL terverifikasi mencapai **${formatSpmiNumber(kpis.correctiveActionCompletionPct, '%')}**, dengan **${kpis.overdueActionsCount} tindakan berstatus Terlambat (Overdue)** yang wajib diprioritaskan oleh penanggung jawab unit terkait.`;
      break;
    case 'Laporan Perbandingan Antar-Unit':
      focusTitle = 'Analisis Komparatif Kinerja Mutu Antar-Unit Al Hasra';
      focusHighlights = `Perbandingan dilakukan terhadap **${unitComparisons.length} entitas aktif** dengan pemisahan klasifikasi yang tegas antara Yayasan (Koordinasi), Unit Sekolah (SMP, SMA, SMK), dan **Islamic Center Al Hasra sebagai Unit Program di bawah Yayasan Al Hasra**.`;
      break;
    case 'Laporan Rekomendasi Manajemen':
      focusTitle = 'Paket Rekomendasi Tindakan Korektif untuk Rapat Tinjauan Manajemen';
      focusHighlights = `Disusun **${recommendations.length} paket rekomendasi terukur** berbatas waktu dan disertai usulan penanggung jawab berdasarkan bukti kesenjangan terverifikasi. ${advisoryNote}`;
      break;
  }

  const sections: StructuredReportSection[] = [
    {
      number: '1',
      title: `1. Identitas & Cakupan — ${safeType}`,
      content: `${baseHeader}\n\n**Fokus Laporan (${focusTitle}):**\n${focusHighlights}`,
    },
    {
      number: '2',
      title: '2. Ringkasan Fakta Terukur & Perbandingan Antar-Unit',
      content: unitSummaryLines || 'Belum ada rekord terverifikasi pada filter aktif.',
    },
    {
      number: '3',
      title: '3. Capaian Per Standar Mutu SPMI',
      content: standardSummaryLines || 'Belum ada rekord standar mutu terverifikasi.',
    },
    {
      number: '4',
      title: '4. Kesenjangan Kinerja & Hipotesis Akar Masalah (Diagnostik)',
      content: gapLines,
    },
    {
      number: '5',
      title: '5. Daftar Risiko Mutu, Audit & RTL Overdue',
      content: riskLines,
    },
    {
      number: '6',
      title: '6. Transparansi Data N/A & Gerbang Validasi',
      content: `${missingSection}\n\n- **Evaluasi Prediktif:** ${predictiveAssessment.explanation}`,
    },
    {
      number: '7',
      title: '7. Rekomendasi Tindakan Korektif & Penanggung Jawab (Bersifat Penasihat)',
      content: `${recLines}\n\n_${advisoryNote}_`,
    },
  ];

  const markdown = [
    `# ${safeType.toUpperCase()} — YAYASAN AL HASRA (SPMI DIGITAL)`,
    ...sections.map(s => `## ${s.title}\n${s.content}`),
    `## 8. Timestamp Pembuatan Laporan\n${analytics.analysisTimestamp}`,
  ].join('\n\n');

  return {
    reportType: safeType,
    documentTitle: `${safeType} — Yayasan Al Hasra`,
    reportingPeriod: analytics.reportingPeriodLabel,
    organizationalScope: analytics.organizationalScopeLabel,
    dataSources: 'spmi_indicator_achievements, spmi_audit_findings (Al Hasra SPMI Digital Verified Records)',
    sections,
    markdown,
  };
}
