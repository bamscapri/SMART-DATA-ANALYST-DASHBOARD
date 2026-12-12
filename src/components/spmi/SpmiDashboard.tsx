import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { AL_HASRA_ORGANIZATIONS, AL_HASRA_SPMI_RECORDS } from '../../data/spmiData';
import {
  computeSpmiAnalytics,
  extractSpmiRawFromDatasetRows,
  formatSpmiNumber,
  INITIAL_SPMI_FILTERS,
  SpmiFilterState,
} from '../../utils/spmiAnalytics';
import { exportToCsv, exportToExcel } from '../../utils/exportUtils';
import { FormattedProse } from '../common/FormattedProse';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  ShieldCheck,
  Filter,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  BotMessageSquare,
  FileSpreadsheet,
  Download,
  Building2,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Lock,
} from 'lucide-react';

interface GaugeMeterProps {
  label: string;
  value: number | null;
  subtitle: string;
  color: string;
}

const GaugeMeter: React.FC<GaugeMeterProps> = ({ label, value, subtitle, color }) => {
  const pct = value === null ? 0 : Math.max(0, Math.min(100, value));
  const radius = 44;
  const circumference = Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)]/50 flex flex-col items-center text-center">
      <svg viewBox="0 0 120 72" className="w-32 h-20 overflow-visible" aria-label={`${label}: ${formatSpmiNumber(value, '%')}`}>
        <path
          d="M 16 60 A 44 44 0 0 1 104 60"
          fill="none"
          stroke="var(--border-color)"
          strokeWidth="10"
          strokeLinecap="round"
        />
        {value !== null && (
          <path
            d="M 16 60 A 44 44 0 0 1 104 60"
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${circumference}`}
            strokeDashoffset={`${offset}`}
          />
        )}
        <text
          x="60"
          y="54"
          textAnchor="middle"
          className="fill-[var(--text-main)] text-[14px] font-bold font-mono"
        >
          {formatSpmiNumber(value, '%')}
        </text>
      </svg>
      <div className="text-xs font-semibold text-[var(--text-main)] mt-1">{label}</div>
      <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{subtitle}</div>
    </div>
  );
};

interface SpmiDashboardProps {
  onSwitchToCustomBi?: () => void;
  hasCustomDatasetOption?: boolean;
}

export const SpmiDashboard: React.FC<SpmiDashboardProps> = ({
  onSwitchToCustomBi,
  hasCustomDatasetOption = false,
}) => {
  const { selectedDataset, currentUser, setCurrentView, addToast } = useApp();
  const { chartTheme, darkMode } = useTheme();

  const [filters, setFilters] = useState<SpmiFilterState>(INITIAL_SPMI_FILTERS);
  const [unitAssignedScope, setUnitAssignedScope] = useState<string>('SMP Al Hasra');
  const [showValidationPanel, setShowValidationPanel] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<
    'overview' | 'charts' | 'findings' | 'ai_report'
  >('overview');
  const [stackedMode, setStackedMode] = useState<'evidence' | 'corrective'>('evidence');

  // Detect SPMI schema in active dataset; fall back to verified institutional records when non-SPMI custom dataset is previewed
  const sourceRows = useMemo(() => {
    const extracted = extractSpmiRawFromDatasetRows(selectedDataset?.data || []);
    return extracted.length > 0 ? extracted : AL_HASRA_SPMI_RECORDS;
  }, [selectedDataset?.data]);

  const isUsingLiveDatasetSchema = useMemo(
    () => extractSpmiRawFromDatasetRows(selectedDataset?.data || []).length > 0,
    [selectedDataset?.data]
  );

  // RBAC: Admin (Koordinator SPMI Yayasan) views all units; User role scopes to assigned unit (non-bypassable view guard)
  const authorizedScope = currentUser.role === 'admin' ? null : unitAssignedScope;

  const analytics = useMemo(
    () => computeSpmiAnalytics(sourceRows, filters, authorizedScope),
    [sourceRows, filters, authorizedScope]
  );

  const unitBarData = useMemo(
    () =>
      analytics.unitComparisons.map(u => ({
        name: u.shortName,
        fullName: u.unitName,
        Target: u.avgTarget ?? 0,
        Aktual: u.avgActual ?? 0,
        CapaianPct: u.achievementPct ?? 0,
        hasData: u.achievementPct !== null,
      })),
    [analytics.unitComparisons]
  );

  const activeFilterCount = useMemo(() => {
    let cnt = 0;
    (Object.keys(INITIAL_SPMI_FILTERS) as (keyof SpmiFilterState)[]).forEach(k => {
      if (k === 'searchQuery') {
        if (filters.searchQuery.trim()) cnt += 1;
      } else if (filters[k] !== 'ALL') {
        cnt += 1;
      }
    });
    return cnt;
  }, [filters]);

  const handleResetFilters = () => setFilters(INITIAL_SPMI_FILTERS);

  const handleExportVerifiedExcel = () => {
    const rowsToExport = analytics.verifiedRecords.map(r => ({
      ID_Rekord: r.record_id,
      Unit: r.school_unit,
      Klasifikasi_Unit: r.unit_type,
      Tahun_Akademik: r.academic_year,
      Semester: r.semester,
      Bulan: r.month,
      Standar_Mutu: r.quality_standard,
      Kode_Indikator: r.indicator_code,
      Indikator: r.indicator_name,
      Target: r.target_value ?? 'N/A',
      Aktual: r.actual_value ?? 'N/A',
      Capaian_Pct: r.achievement_pct ?? 'N/A',
      Status_Capaian: r.achievement_status,
      Status_Bukti: r.evidence_status,
      Status_Persetujuan: r.approval_status,
      Temuan_Audit: r.audit_finding,
      Tindakan_Korektif: r.corrective_action,
      Status_Tindakan_Korektif: r.corrective_action_status,
      Penanggung_Jawab: r.responsible_party,
    }));
    exportToExcel(rowsToExport, 'SPMI_Verified', 'Al_Hasra_SPMI_Terverifikasi.xlsx');
    addToast('success', 'Ekspor Excel SPMI Selesai', `${rowsToExport.length} rekord terverifikasi diekspor.`);
  };

  const handleExportVerifiedCsv = () => {
    const rowsToExport = analytics.verifiedRecords.map(r => ({
      ID_Rekord: r.record_id,
      Unit: r.school_unit,
      Klasifikasi_Unit: r.unit_type,
      Periode: `${r.academic_year} ${r.semester} (${r.month})`,
      Standar_Mutu: r.quality_standard,
      Kode_Indikator: r.indicator_code,
      Target: r.target_value ?? 'N/A',
      Aktual: r.actual_value ?? 'N/A',
      Capaian_Pct: r.achievement_pct ?? 'N/A',
      Status_Bukti: r.evidence_status,
      Status_Persetujuan: r.approval_status,
      Status_Tindakan_Korektif: r.corrective_action_status,
    }));
    exportToCsv(rowsToExport, 'Al_Hasra_SPMI_Terverifikasi.csv');
    addToast('success', 'Ekspor CSV SPMI Selesai');
  };

  const getHeatmapStyle = (pct: number | null): React.CSSProperties => {
    if (pct === null) {
      return {
        backgroundColor: 'var(--bg-secondary)',
        color: 'var(--text-secondary)',
      };
    }
    if (pct >= 98) {
      return {
        backgroundColor: darkMode ? 'rgba(63, 125, 88, 0.45)' : 'rgba(63, 125, 88, 0.2)',
        color: 'var(--text-main)',
      };
    }
    if (pct >= 92) {
      return {
        backgroundColor: darkMode ? 'rgba(196, 154, 108, 0.32)' : 'rgba(196, 154, 108, 0.25)',
        color: 'var(--text-main)',
      };
    }
    return {
      backgroundColor: darkMode ? 'rgba(181, 71, 46, 0.42)' : 'rgba(181, 71, 46, 0.18)',
      color: 'var(--text-main)',
    };
  };

  const STATUS_COLORS: Record<string, string> = {
    'Melampaui Target': chartTheme.success || '#3F7D58',
    Tercapai: chartTheme.primary || '#7B4B2A',
    'Belum Tercapai': chartTheme.warning || '#C88A2E',
    'N/A': chartTheme.secondary || '#8C7A6B',
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      {/* Top Institutional Header */}
      <section className="p-5 rounded-2xl surface-card flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--color-primary)]">Al Hasra SPMI Digital</span>
            <span aria-hidden="true">·</span>
            <span>Integrated Quality Data Analyst</span>
            <span aria-hidden="true">·</span>
            <span>
              Peran:{' '}
              <strong className="text-[var(--text-main)]">
                {currentUser.role === 'admin'
                  ? 'Koordinator SPMI Yayasan (Lintas Unit)'
                  : `Auditor / Operator (${unitAssignedScope})`}
              </strong>
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-main)] tracking-tight">
            Dashboard Analitik Penjaminan Mutu Internal (SPMI) Yayasan Al Hasra
          </h1>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)] tabular-nums">
            <span>
              Periode: <strong className="text-[var(--text-main)]">{analytics.reportingPeriodLabel}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Cakupan: <strong className="text-[var(--text-main)]">{analytics.organizationalScopeLabel}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Sumber:{' '}
              <strong className="text-[var(--text-main)]">
                {isUsingLiveDatasetSchema ? selectedDataset?.name : 'Dataset Resmi Al Hasra SPMI'}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {currentUser.role !== 'admin' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] text-xs">
              <Lock className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <select
                aria-label="Cakupan Unit Terotorisasi"
                value={unitAssignedScope}
                onChange={(e) => setUnitAssignedScope(e.target.value)}
                className="bg-transparent font-semibold text-[var(--text-main)] focus:outline-none cursor-pointer"
              >
                {AL_HASRA_ORGANIZATIONS.filter(o => o.unitType !== 'Foundation').map(o => (
                  <option key={o.id} value={o.name}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {hasCustomDatasetOption && onSwitchToCustomBi && (
            <button
              type="button"
              onClick={onSwitchToCustomBi}
              className="px-3 py-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] hover:bg-[var(--bg-caramel-soft)] text-xs font-semibold text-[var(--text-main)] transition-theme whitespace-nowrap cursor-pointer"
            >
              Mode BI Dataset Kustom
            </button>
          )}

          <button
            type="button"
            onClick={() => setCurrentView('ai_analyst')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--text-on-primary)] text-xs font-semibold transition-theme whitespace-nowrap cursor-pointer"
          >
            <BotMessageSquare className="w-3.5 h-3.5" />
            <span>Tanya AI Data Analyst</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentView('summary')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] hover:bg-[var(--bg-caramel-soft)] text-[var(--text-main)] text-xs font-semibold transition-theme whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--color-primary)]" />
            <span>Buat Laporan Resmi</span>
          </button>
        </div>
      </section>

      {/* 7-Step Validation Gate Banner */}
      <section className="p-4 rounded-xl surface-card space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--color-success)' }} />
            <span className="font-bold text-[var(--text-main)]">
              Gerbang Validasi 7-Tahap & Integritas Data Resmi:
            </span>
            <span className="text-[var(--text-secondary)] tabular-nums">
              {analytics.validation.verifiedOfficialCount} Terverifikasi Resmi ·{' '}
              <strong style={{ color: 'var(--color-warning)' }}>
                {analytics.validation.excludedUnverifiedCount} Draft/Pending Dikecualikan
              </strong>{' '}
              · {analytics.validation.missingActualCount} Bernilai N/A
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowValidationPanel(p => !p)}
            className="flex items-center gap-1 text-[var(--color-primary)] font-semibold hover:underline self-start sm:self-auto whitespace-nowrap cursor-pointer"
          >
            <span>{showValidationPanel ? 'Sembunyikan Detail Validasi' : 'Lihat Detail 7 Cek Validasi'}</span>
            {showValidationPanel ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
          {analytics.validation.missingDataImpactNote}
        </div>

        {showValidationPanel && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-[var(--border-color)] text-xs">
            {analytics.validation.validationChecklist.map(chk => (
              <div
                key={chk.step}
                className="p-3 rounded-lg bg-[var(--bg-secondary)]/60 border border-[var(--border-color)] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-main)]">{chk.step}</span>
                  <span
                    className="text-[10px] font-bold uppercase"
                    style={{
                      color: chk.status === 'PASS' ? 'var(--color-success)' : 'var(--color-warning)',
                    }}
                  >
                    {chk.status}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">{chk.detail}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Consistent 10-Dimension Institutional Filter Bar */}
      <section aria-label="Filter Terpadu SPMI" className="p-4 rounded-xl surface-card space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-[var(--text-main)]">
            <Filter className="w-4 h-4 text-[var(--color-primary)]" />
            <span>Filter Konsisten Lintas KPI, Grafik & Laporan (10 Dimensi)</span>
            {activeFilterCount > 0 && (
              <span className="text-[11px] font-semibold text-[var(--color-primary)] tabular-nums">
                ({activeFilterCount} filter aktif)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportVerifiedCsv}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-caramel-soft)] text-[var(--text-main)] font-medium whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportVerifiedExcel}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-caramel-soft)] text-[var(--text-main)] font-medium whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-caramel-soft)] text-[var(--color-primary)] font-semibold whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filter</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {/* 1. Academic Year */}
          <div>
            <label htmlFor="f-year" className="block text-[10px] font-semibold text-[var(--text-secondary)] mb-1">
              Tahun Akademik
            </label>
            <select
              id="f-year"
              value={filters.academicYear}
              onChange={(e) => setFilters(prev => ({ ...prev, academicYear: e.target.value }))}
              className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-[var(--text-main)]"
            >
              <option value="ALL">Semua Tahun</option>
              {analytics.filterOptions.academicYears.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          {/* 2. Semester */}
          <div>
            <label htmlFor="f-sem" className="block text-[10px] font-semibold text-[var(--text-secondary)] mb-1">
              Semester
            </label>
            <select
              id="f-sem"
              value={filters.semester}
              onChange={(e) => setFilters(prev => ({ ...prev, semester: e.target.value }))}
              className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-[var(--text-main)]"
            >
              <option value="ALL">Semua Semester</option>
              {analytics.filterOptions.semesters.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* 3. Month */}
          <div>
            <label htmlFor="f-month" className="block text-[10px] font-semibold text-[var(--text-secondary)] mb-1">
              Bulan
            </label>
            <select
              id="f-month"
              value={filters.month}
              onChange={(e) => setFilters(prev => ({ ...prev, month: e.target.value }))}
              className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-[var(--text-main)]"
            >
              <option value="ALL">Semua Bulan</option>
              {analytics.filterOptions.months.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          {/* 4. Organization */}
          <div>
            <label htmlFor="f-org" className="block text-[10px] font-semibold text-[var(--text-secondary)] mb-1">
              Organisasi
            </label>
            <select
              id="f-org"
              value={filters.organization}
              onChange={(e) => setFilters(prev => ({ ...prev, organization: e.target.value }))}
              className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-[var(--text-main)]"
            >
              <option value="ALL">Yayasan Al Hasra</option>
              {analytics.filterOptions.organizations.map(o => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </div>

          {/* 5. School Unit / Program Unit */}
          <div>
            <label htmlFor="f-unit" className="block text-[10px] font-semibold text-[var(--text-secondary)] mb-1">
              Unit Sekolah / Program
            </label>
            <select
              id="f-unit"
              disabled={currentUser.role !== 'admin'}
              value={currentUser.role !== 'admin' ? unitAssignedScope : filters.schoolUnit}
              onChange={(e) => setFilters(prev => ({ ...prev, schoolUnit: e.target.value }))}
              className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-[var(--text-main)] disabled:opacity-60"
            >
              <option value="ALL">Semua Unit (5 Unit)</option>
              {analytics.filterOptions.schoolUnits.map(u => (
                <option key={u} value={u}>
                  {u === 'Islamic Center Al Hasra' ? `${u} (Unit Program)` : u}
                </option>
              ))}
            </select>
          </div>

          {/* 6. Program */}
          <div>
            <label htmlFor="f-prog" className="block text-[10px] font-semibold text-[var(--text-secondary)] mb-1">
              Program
            </label>
            <select
              id="f-prog"
              value={filters.program}
              onChange={(e) => setFilters(prev => ({ ...prev, program: e.target.value }))}
              className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-[var(--text-main)]"
            >
              <option value="ALL">Semua Program</option>
              {analytics.filterOptions.programs.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {/* 7. Quality Standard */}
          <div>
            <label htmlFor="f-std" className="block text-[10px] font-semibold text-[var(--text-secondary)] mb-1">
              Standar Mutu
            </label>
            <select
              id="f-std"
              value={filters.qualityStandard}
              onChange={(e) => setFilters(prev => ({ ...prev, qualityStandard: e.target.value }))}
              className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-[var(--text-main)]"
            >
              <option value="ALL">Semua Standar</option>
              {analytics.filterOptions.qualityStandards.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* 8. Indicator */}
          <div>
            <label htmlFor="f-ind" className="block text-[10px] font-semibold text-[var(--text-secondary)] mb-1">
              Indikator
            </label>
            <select
              id="f-ind"
              value={filters.indicator}
              onChange={(e) => setFilters(prev => ({ ...prev, indicator: e.target.value }))}
              className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-[var(--text-main)]"
            >
              <option value="ALL">Semua Indikator</option>
              {analytics.filterOptions.indicators.map(ind => (
                <option key={ind} value={ind}>{ind}</option>
              ))}
            </select>
          </div>

          {/* 9. Achievement Status */}
          <div>
            <label htmlFor="f-ach" className="block text-[10px] font-semibold text-[var(--text-secondary)] mb-1">
              Status Capaian
            </label>
            <select
              id="f-ach"
              value={filters.achievementStatus}
              onChange={(e) => setFilters(prev => ({ ...prev, achievementStatus: e.target.value }))}
              className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-[var(--text-main)]"
            >
              <option value="ALL">Semua Status Capaian</option>
              {analytics.filterOptions.achievementStatuses.map(st => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          {/* 10. Corrective Action Status */}
          <div>
            <label htmlFor="f-rtl" className="block text-[10px] font-semibold text-[var(--text-secondary)] mb-1">
              Status Tindakan Korektif
            </label>
            <select
              id="f-rtl"
              value={filters.correctiveActionStatus}
              onChange={(e) => setFilters(prev => ({ ...prev, correctiveActionStatus: e.target.value }))}
              className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-[var(--text-main)]"
            >
              <option value="ALL">Semua Status RTL</option>
              {analytics.filterOptions.correctiveActionStatuses.map(st => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          {/* Search */}
          <div className="col-span-2">
            <label htmlFor="f-search" className="block text-[10px] font-semibold text-[var(--text-secondary)] mb-1">
              Cari Kode, Temuan Audit, atau Penanggung Jawab
            </label>
            <input
              id="f-search"
              type="text"
              value={filters.searchQuery}
              onChange={(e) => setFilters(prev => ({ ...prev, searchQuery: e.target.value }))}
              placeholder="Contoh: SMK-SAR-01, kalibrasi, Hubin..."
              className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-3 py-1.5 text-[var(--text-main)]"
            />
          </div>
        </div>
      </section>

      {/* Executive KPI Cards (Strictly Verified Records Only; N/A when Missing) */}
      <section aria-label="KPI Eksekutif SPMI" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-xl surface-card space-y-1">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)] block">
            Rata-Rata Capaian Resmi
          </span>
          <div className="text-2xl font-bold font-mono tabular-nums text-[var(--color-primary)]">
            {formatSpmiNumber(analytics.kpis.overallAchievementPct, '%')}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            Target {formatSpmiNumber(analytics.kpis.avgTarget)} vs Aktual {formatSpmiNumber(analytics.kpis.avgActual)}
          </div>
        </div>

        <div className="p-4 rounded-xl surface-card space-y-1">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)] block">
            Kelengkapan Bukti Dukung
          </span>
          <div className="text-2xl font-bold font-mono tabular-nums" style={{ color: 'var(--color-success)' }}>
            {formatSpmiNumber(analytics.kpis.evidenceCompletionPct, '%')}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            Dari {analytics.kpis.verifiedRecordsCount} rekord terverifikasi
          </div>
        </div>

        <div className="p-4 rounded-xl surface-card space-y-1">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)] block">
            Temuan Audit Aktif
          </span>
          <div className="text-2xl font-bold font-mono tabular-nums" style={{ color: 'var(--color-warning)' }}>
            {analytics.kpis.auditFindingsCount}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            Mayor: {analytics.kpis.majorFindingsCount} temuan
          </div>
        </div>

        <div className="p-4 rounded-xl surface-card space-y-1">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)] block">
            Penyelesaian RTL (Tindakan)
          </span>
          <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-main)]">
            {formatSpmiNumber(analytics.kpis.correctiveActionCompletionPct, '%')}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            Tindakan korektif tuntas
          </div>
        </div>

        <div className="p-4 rounded-xl surface-card space-y-1">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)] block">
            RTL Terlambat (Overdue)
          </span>
          <div
            className="text-2xl font-bold font-mono tabular-nums"
            style={{ color: analytics.kpis.overdueActionsCount > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}
          >
            {analytics.kpis.overdueActionsCount}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            Risiko kepatuhan batas waktu
          </div>
        </div>

        <div className="p-4 rounded-xl surface-card space-y-1">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)] block">
            Data N/A & Non-Verified
          </span>
          <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-main)]">
            {analytics.kpis.missingRecordsCount} / {analytics.kpis.excludedUnverifiedCount}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            N/A aktual / Draft dikecualikan
          </div>
        </div>
      </section>

      {/* Workspace View Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { key: 'overview' as const, label: 'Ringkasan Unit, Gauge & Target vs Aktual' },
          { key: 'charts' as const, label: '8 Visualisasi Analitik (Line, Radar, Heatmap, Stacked)' },
          { key: 'findings' as const, label: `Audit, Risiko & Tindakan Korektif (${analytics.risks.length})` },
          { key: 'ai_report' as const, label: 'Analisis AI 12-Bagian & Rekomendasi' },
        ].map(t => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-theme cursor-pointer ${
              activeTab === t.key
                ? 'bg-[var(--color-primary)] text-[var(--text-on-primary)]'
                : 'bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-[var(--bg-caramel-soft)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: UNIT COMPARISON, PROGRESS GAUGES & TARGET VS ACTUAL BAR + STATUS DONUT */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Progress / Gauge Chart Section */}
          <section className="p-5 rounded-xl surface-card space-y-3">
            <h2 className="text-sm font-bold text-[var(--text-main)]">
              Progress / Gauge Chart — Ketercapaian Mutu, Bukti Dukung & Penyelesaian RTL
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <GaugeMeter
                label="Capaian Indikator Resmi"
                value={analytics.kpis.overallAchievementPct}
                subtitle={`Dari ${analytics.kpis.verifiedRecordsCount} rekord terverifikasi`}
                color={chartTheme.primary || '#7B4B2A'}
              />
              <GaugeMeter
                label="Kelengkapan Bukti Dukung"
                value={analytics.kpis.evidenceCompletionPct}
                subtitle="Proporsi bukti berstatus Lengkap"
                color={chartTheme.success || '#3F7D58'}
              />
              <GaugeMeter
                label="Penyelesaian Tindakan Korektif"
                value={analytics.kpis.correctiveActionCompletionPct}
                subtitle={`${analytics.kpis.overdueActionsCount} tindakan melewati tenggat`}
                color={chartTheme.warning || '#C88A2E'}
              />
            </div>
          </section>

          {/* Bar Chart (Target vs Aktual) + Pie/Donut Chart (Status Distribution) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <article className="lg:col-span-7 p-5 rounded-xl surface-card space-y-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-main)]">
                  Bar Chart — Perbandingan Target vs Aktual per Unit Organisasi
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Rata-rata skor target terhadap realisasi aktual (rekord berstatus Verified)
                </p>
              </div>
              <div className="h-[290px]">
                {unitBarData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[var(--text-secondary)]">
                    Tidak ada rekord terverifikasi yang memenuhi filter saat ini.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={unitBarData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                      <XAxis dataKey="name" tick={{ fill: chartTheme.axisTickColor, fontSize: 11 }} />
                      <YAxis domain={[0, 105]} tick={{ fill: chartTheme.axisTickColor, fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: chartTheme.tooltipBg,
                          borderColor: chartTheme.tooltipBorder,
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="Target" fill={chartTheme.secondary || '#B59E8C'} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Aktual" fill={chartTheme.primary || '#7B4B2A'} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </article>

            <article className="lg:col-span-5 p-5 rounded-xl surface-card space-y-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-main)]">
                  Donut Chart — Distribusi Status Capaian Mutu
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Melampaui Target, Tercapai, Belum Tercapai, dan Data N/A
                </p>
              </div>
              <div className="h-[220px]">
                {analytics.statusDistribution.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[var(--text-secondary)]">
                    Belum ada data terdistribusi.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.statusDistribution}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {analytics.statusDistribution.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={STATUS_COLORS[entry.name] || chartTheme.palette[idx % chartTheme.palette.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: chartTheme.tooltipBg,
                          borderColor: chartTheme.tooltipBorder,
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                {analytics.statusDistribution.map(st => (
                  <div key={st.name} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--bg-secondary)]/60">
                    <span className="truncate font-medium text-[var(--text-main)]">{st.name}</span>
                    <span className="font-mono tabular-nums font-bold text-[var(--color-primary)]">
                      {st.value} ({st.pct}%)
                    </span>
                  </div>
                ))}
              </div>
            </article>
          </div>

          {/* Organizational Unit Comparison Table */}
          <section className="p-5 rounded-xl surface-card space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[var(--color-primary)]" />
                  <span>Perbandingan Kinerja Antar-Unit Yayasan Al Hasra</span>
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Islamic Center Al Hasra diklasifikasikan secara eksplisit sebagai Unit Program di bawah Yayasan Al Hasra (bukan sekolah mandiri).
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-b border-[var(--border-color)]">
                  <tr>
                    <th className="p-3 font-semibold">Unit Organisasi</th>
                    <th className="p-3 font-semibold">Klasifikasi</th>
                    <th className="p-3 font-semibold text-right">Verified / Non-Verified</th>
                    <th className="p-3 font-semibold text-right">Rata Target</th>
                    <th className="p-3 font-semibold text-right">Rata Aktual</th>
                    <th className="p-3 font-semibold text-right">Capaian %</th>
                    <th className="p-3 font-semibold text-right">Bukti Lengkap</th>
                    <th className="p-3 font-semibold text-right">Temuan Audit</th>
                    <th className="p-3 font-semibold text-right">RTL Overdue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {analytics.unitComparisons.map(u => (
                    <tr key={u.unitName} className="hover:bg-[var(--bg-caramel-soft)]/40">
                      <td className="p-3 font-bold text-[var(--text-main)]">{u.unitName}</td>
                      <td className="p-3 text-[var(--text-secondary)]">{u.classificationLabel}</td>
                      <td className="p-3 text-right font-mono tabular-nums">
                        {u.verifiedCount} / {u.excludedUnverifiedCount}
                      </td>
                      <td className="p-3 text-right font-mono tabular-nums">{formatSpmiNumber(u.avgTarget)}</td>
                      <td className="p-3 text-right font-mono tabular-nums">{formatSpmiNumber(u.avgActual)}</td>
                      <td className="p-3 text-right font-mono tabular-nums font-bold text-[var(--color-primary)]">
                        {formatSpmiNumber(u.achievementPct, '%')}
                      </td>
                      <td className="p-3 text-right font-mono tabular-nums">{formatSpmiNumber(u.evidenceCompletePct, '%')}</td>
                      <td className="p-3 text-right font-mono tabular-nums">{u.auditFindings}</td>
                      <td
                        className="p-3 text-right font-mono tabular-nums font-bold"
                        style={{ color: u.overdueActions > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}
                      >
                        {u.overdueActions}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: ALL REMAINING CHARTS (LINE, AREA, STACKED BAR, RADAR, HEATMAP) */}
      {activeTab === 'charts' && (
        <div className="space-y-5">
          {/* Line Chart + Area Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <article className="p-5 rounded-xl surface-card space-y-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[var(--color-primary)]" />
                  <span>Line Chart — Tren Historis Capaian Mutu (%)</span>
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {analytics.predictiveAssessment.explanation}
                </p>
              </div>
              <div className="h-[260px]">
                {analytics.historicalTrend.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[var(--text-secondary)]">
                    Tidak ada seri waktu historis terverifikasi pada filter saat ini.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.historicalTrend} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                      <XAxis dataKey="month" tick={{ fill: chartTheme.axisTickColor, fontSize: 11 }} />
                      <YAxis domain={[70, 110]} tick={{ fill: chartTheme.axisTickColor, fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: chartTheme.tooltipBg,
                          borderColor: chartTheme.tooltipBorder,
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Line
                        type="monotone"
                        dataKey="achievementPct"
                        name="Capaian (%)"
                        stroke={chartTheme.primary || '#7B4B2A'}
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </article>

            <article className="p-5 rounded-xl surface-card space-y-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-main)]">
                  Area Chart — Trajektori Skor Target vs Realisasi Aktual Bulanan
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Menampilkan deviasi area aktual terhadap baseline target periode historis
                </p>
              </div>
              <div className="h-[260px]">
                {analytics.historicalTrend.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[var(--text-secondary)]">
                    Tidak ada seri waktu historis pada filter saat ini.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={analytics.historicalTrend} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                      <XAxis dataKey="month" tick={{ fill: chartTheme.axisTickColor, fontSize: 11 }} />
                      <YAxis tick={{ fill: chartTheme.axisTickColor, fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: chartTheme.tooltipBg,
                          borderColor: chartTheme.tooltipBorder,
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Area
                        type="monotone"
                        dataKey="avgTarget"
                        name="Rata-Rata Target"
                        stroke={chartTheme.secondary || '#A38B78'}
                        fill={chartTheme.secondary || '#A38B78'}
                        fillOpacity={0.2}
                      />
                      <Area
                        type="monotone"
                        dataKey="avgActual"
                        name="Rata-Rata Aktual"
                        stroke={chartTheme.success || '#3F7D58'}
                        fill={chartTheme.success || '#3F7D58'}
                        fillOpacity={0.3}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </article>
          </div>

          {/* Stacked Bar Chart + Radar Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <article className="p-5 rounded-xl surface-card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[var(--text-main)]">
                    Stacked Bar Chart — Monitoring Bukti Dukung & Progres RTL
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Distribusi kelengkapan bukti atau progres tindakan korektif per unit
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[11px]">
                  <button
                    type="button"
                    onClick={() => setStackedMode('evidence')}
                    className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                      stackedMode === 'evidence'
                        ? 'bg-[var(--color-primary)] text-[var(--text-on-primary)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Bukti Dukung
                  </button>
                  <button
                    type="button"
                    onClick={() => setStackedMode('corrective')}
                    className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                      stackedMode === 'corrective'
                        ? 'bg-[var(--color-primary)] text-[var(--text-on-primary)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Tindakan Korektif
                  </button>
                </div>
              </div>

              <div className="h-[270px]">
                <ResponsiveContainer width="100%" height="100%">
                  {stackedMode === 'evidence' ? (
                    <BarChart data={analytics.evidenceStackedByUnit}>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                      <XAxis dataKey="unit" tick={{ fill: chartTheme.axisTickColor, fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fill: chartTheme.axisTickColor, fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: chartTheme.tooltipBg,
                          borderColor: chartTheme.tooltipBorder,
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="Lengkap" stackId="ev" fill={chartTheme.success || '#3F7D58'} />
                      <Bar dataKey="Sebagian" stackId="ev" fill={chartTheme.warning || '#C88A2E'} />
                      <Bar dataKey="Tidak Tersedia" stackId="ev" fill={chartTheme.danger || '#B5472E'} />
                    </BarChart>
                  ) : (
                    <BarChart data={analytics.correctiveActionStackedByUnit}>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                      <XAxis dataKey="unit" tick={{ fill: chartTheme.axisTickColor, fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fill: chartTheme.axisTickColor, fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: chartTheme.tooltipBg,
                          borderColor: chartTheme.tooltipBorder,
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="Selesai" stackId="rtl" fill={chartTheme.success || '#3F7D58'} />
                      <Bar dataKey="Dalam Proses" stackId="rtl" fill={chartTheme.primary || '#7B4B2A'} />
                      <Bar dataKey="Terlambat (Overdue)" stackId="rtl" fill={chartTheme.danger || '#B5472E'} />
                      <Bar dataKey="Belum Dimulai" stackId="rtl" fill={chartTheme.secondary || '#9E8D7F'} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </article>

            <article className="p-5 rounded-xl surface-card space-y-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-main)]">
                  Radar Chart — Profil Capaian Lintas Standar Mutu (%)
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Pemetaan capaian SMP, SMA, dan SMK Al Hasra pada setiap Standar Nasional/Yayasan
                </p>
              </div>
              <div className="h-[270px]">
                {analytics.radarByStandard.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[var(--text-secondary)]">
                    Data standar belum memadai untuk grafik radar.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={analytics.radarByStandard}>
                      <PolarGrid stroke={chartTheme.gridStroke} />
                      <PolarAngleAxis dataKey="standard" tick={{ fill: chartTheme.axisTickColor, fontSize: 10 }} />
                      <PolarRadiusAxis domain={[0, 110]} tick={{ fill: chartTheme.axisTickColor, fontSize: 9 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: chartTheme.tooltipBg,
                          borderColor: chartTheme.tooltipBorder,
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Radar name="SMP" dataKey="SMP" stroke={chartTheme.primary || '#7B4B2A'} fill={chartTheme.primary || '#7B4B2A'} fillOpacity={0.22} />
                      <Radar name="SMA" dataKey="SMA" stroke={chartTheme.success || '#3F7D58'} fill={chartTheme.success || '#3F7D58'} fillOpacity={0.2} />
                      <Radar name="SMK" dataKey="SMK" stroke={chartTheme.warning || '#C88A2E'} fill={chartTheme.warning || '#C88A2E'} fillOpacity={0.2} />
                    </RadarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </article>
          </div>

          {/* Heatmap: Unit x Standard */}
          <section className="p-5 rounded-xl surface-card space-y-3">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-main)]">
                Heatmap — Matriks Capaian Unit Organisasi × Standar Mutu (%)
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Sel bernilai N/A menandakan standar belum diujikan atau data aktual unit belum terisi pada periode terfilter.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] text-center border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-secondary)] text-[var(--text-secondary)]">
                    <th className="p-2.5 text-left font-semibold border border-[var(--border-color)]">
                      Standar Mutu / Unit
                    </th>
                    {analytics.heatmapMatrix.units.map(u => (
                      <th key={u} className="p-2.5 font-semibold border border-[var(--border-color)] whitespace-nowrap">
                        {u === 'Islamic Center Al Hasra' ? 'Islamic Center (Program)' : u}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {analytics.heatmapMatrix.standards.map(std => (
                    <tr key={std}>
                      <td className="p-2.5 text-left font-semibold text-[var(--text-main)] border border-[var(--border-color)] bg-[var(--bg-card)]">
                        {std}
                      </td>
                      {analytics.heatmapMatrix.units.map(u => {
                        const cell = analytics.heatmapMatrix.cells.find(
                          c => c.unit === u && c.standard === std
                        );
                        const pct = cell?.achievementPct ?? null;
                        return (
                          <td
                            key={`${u}-${std}`}
                            style={getHeatmapStyle(pct)}
                            className="p-2.5 font-mono tabular-nums font-bold border border-[var(--border-color)]"
                          >
                            {formatSpmiNumber(pct, '%')}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: DIAGNOSTIC GAPS, RISKS, AUDIT FINDINGS, RTL & UNVERIFIED TRACEABILITY */}
      {activeTab === 'findings' && (
        <div className="space-y-5">
          {/* Risk Register */}
          <section className="p-5 rounded-xl surface-card space-y-3">
            <h2 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" style={{ color: 'var(--color-danger)' }} />
              <span>Analitik Risiko Mutu & Tindakan Korektif Terlambat (Overdue)</span>
            </h2>
            {analytics.risks.length === 0 ? (
              <div className="text-xs text-[var(--text-secondary)] py-4">
                Tidak terdapat temuan risiko aktif pada kombinasi filter saat ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-b border-[var(--border-color)]">
                    <tr>
                      <th className="p-3 font-semibold">Risiko</th>
                      <th className="p-3 font-semibold">Unit & Kode</th>
                      <th className="p-3 font-semibold">Temuan Audit / Masalah</th>
                      <th className="p-3 font-semibold">Bukti</th>
                      <th className="p-3 font-semibold">Status RTL & Tenggat</th>
                      <th className="p-3 font-semibold">Penanggung Jawab</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-color)]">
                    {analytics.risks.map(rk => (
                      <tr key={rk.id}>
                        <td className="p-3 font-bold font-mono" style={{
                          color: rk.severity === 'CRITICAL' ? 'var(--color-danger)' : rk.severity === 'HIGH' ? 'var(--color-warning)' : 'var(--color-primary)'
                        }}>
                          {rk.severity}
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-[var(--text-main)]">{rk.unit}</div>
                          <div className="text-[11px] font-mono text-[var(--text-secondary)]">{rk.indicatorCode}</div>
                        </td>
                        <td className="p-3 text-[var(--text-main)] max-w-md">{rk.issue}</td>
                        <td className="p-3 text-[var(--text-secondary)]">{rk.evidenceStatus}</td>
                        <td className="p-3">
                          <div className="font-semibold text-[var(--text-main)]">{rk.correctiveActionStatus}</div>
                          <div className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">Batas: {rk.dueDate}</div>
                        </td>
                        <td className="p-3 text-[var(--text-main)]">{rk.responsibleParty}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Diagnostic Performance Gaps */}
          <section className="p-5 rounded-xl surface-card space-y-3">
            <h2 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[var(--color-primary)]" />
              <span>Diagnostik Kesenjangan Kinerja (Fakta Target vs Aktual & Hipotesis Penyebab)</span>
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-b border-[var(--border-color)]">
                  <tr>
                    <th className="p-3 font-semibold">Unit & Indikator</th>
                    <th className="p-3 font-semibold text-right">Target</th>
                    <th className="p-3 font-semibold text-right">Aktual</th>
                    <th className="p-3 font-semibold text-right">Capaian %</th>
                    <th className="p-3 font-semibold">Hipotesis Akar Masalah (Interpretasi)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {analytics.diagnosticFindings.gaps.map(g => (
                    <tr key={`${g.unit}-${g.indicatorCode}`}>
                      <td className="p-3">
                        <div className="font-bold text-[var(--text-main)]">{g.unit} · {g.indicatorCode}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">{g.indicatorName}</div>
                      </td>
                      <td className="p-3 text-right font-mono tabular-nums">{formatSpmiNumber(g.target)}</td>
                      <td className="p-3 text-right font-mono tabular-nums">{formatSpmiNumber(g.actual)}</td>
                      <td className="p-3 text-right font-mono tabular-nums font-bold text-[var(--color-primary)]">
                        {formatSpmiNumber(g.achievementPct, '%')}
                      </td>
                      <td className="p-3 text-[var(--text-secondary)]">{g.possibleRootCauseHypothesis}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Excluded Unverified Records Traceability */}
          {analytics.excludedRecords.length > 0 && (
            <section className="p-5 rounded-xl surface-card space-y-2.5">
              <h2 className="text-sm font-bold text-[var(--text-main)]">
                Rekord Belum Terverifikasi / Dikecualikan dari Kalkulasi Resmi ({analytics.excludedRecords.length})
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Sesuai kebijakan tata kelola validasi data SPMI, rekord berstatus Draft atau Pending Verification tetap ditampilkan untuk transparansi audit tetapi TIDAK dimasukkan dalam KPI capaian resmi.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-b border-[var(--border-color)]">
                    <tr>
                      <th className="p-2.5 font-semibold">ID Rekord</th>
                      <th className="p-2.5 font-semibold">Unit</th>
                      <th className="p-2.5 font-semibold">Indikator</th>
                      <th className="p-2.5 font-semibold">Status Persetujuan</th>
                      <th className="p-2.5 font-semibold">Catatan Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-color)]">
                    {analytics.excludedRecords.map(rec => (
                      <tr key={rec.record_id}>
                        <td className="p-2.5 font-mono text-[var(--text-main)]">{rec.record_id}</td>
                        <td className="p-2.5 font-semibold text-[var(--text-main)]">{rec.school_unit}</td>
                        <td className="p-2.5 text-[var(--text-secondary)]">{rec.indicator_name}</td>
                        <td className="p-2.5 font-semibold" style={{ color: 'var(--color-warning)' }}>
                          {rec.approval_status}
                        </td>
                        <td className="p-2.5 text-[var(--text-secondary)]">{rec.validation_notes.join(' ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 4: MANDATORY 12-SECTION AI ANALYTICAL RESPONSE & PRESCRIPTIVE RECOMMENDATIONS */}
      {activeTab === 'ai_report' && (
        <div className="space-y-5">
          {/* Prescriptive Action Table */}
          <section className="p-5 rounded-xl surface-card space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--color-success)' }} />
                  <span>Rekomendasi Perbaikan Berbasis Bukti (Terukur, Berbatas Waktu & Berpenanggung Jawab)</span>
                </h2>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  Seluruh rekomendasi yang dihasilkan bersifat penasihat (advisory) dan wajib melalui persetujuan pejabat berwenang Yayasan Al Hasra sebelum dieksekusi.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-b border-[var(--border-color)]">
                  <tr>
                    <th className="p-3 font-semibold">Prioritas</th>
                    <th className="p-3 font-semibold">Unit & Masalah Terukur</th>
                    <th className="p-3 font-semibold">Tindakan & Target Terukur</th>
                    <th className="p-3 font-semibold">Batas Waktu</th>
                    <th className="p-3 font-semibold">Penanggung Jawab</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {analytics.recommendations.map(rec => (
                    <tr key={rec.id}>
                      <td className="p-3 font-bold font-mono" style={{
                        color: rec.priority === 'CRITICAL' ? 'var(--color-danger)' : rec.priority === 'HIGH' ? 'var(--color-warning)' : 'var(--color-primary)'
                      }}>
                        {rec.priority}
                      </td>
                      <td className="p-3 space-y-0.5">
                        <div className="font-bold text-[var(--text-main)]">{rec.unit}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">{rec.problemSummary}</div>
                        <div className="text-[10px] font-mono text-[var(--color-primary)]">{rec.evidenceBasis}</div>
                      </td>
                      <td className="p-3 space-y-0.5">
                        <div className="font-medium text-[var(--text-main)]">{rec.action}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">Target: {rec.targetMetric}</div>
                      </td>
                      <td className="p-3 text-[11px] whitespace-nowrap text-[var(--text-secondary)]">{rec.timeframe}</td>
                      <td className="p-3 font-semibold text-[var(--text-main)]">{rec.responsibleParty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 12-Section Analytical Response */}
          <section className="p-6 rounded-xl surface-card space-y-3">
            <h2 className="text-sm font-bold text-[var(--text-main)]">
              Ringkasan Analisis 12-Bagian Standar Al Hasra SPMI Digital
            </h2>
            <FormattedProse
              text={analytics.narrative12SectionsMarkdown}
              className="text-xs sm:text-sm text-[var(--text-main)]"
            />
          </section>
        </div>
      )}
    </div>
  );
};
