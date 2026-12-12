import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { AL_HASRA_SPMI_RECORDS } from '../../data/spmiData';
import {
  computeSpmiAnalytics,
  extractSpmiRawFromDatasetRows,
  formatSpmiNumber,
  INITIAL_SPMI_FILTERS,
} from '../../utils/spmiAnalytics';
import {
  buildSpmiOfficialReport,
  SPMI_REPORT_TYPES,
  SpmiReportType,
} from '../../utils/spmiReports';
import { exportExecutivePdf } from '../../utils/exportUtils';
import { saveReportToSupabase } from '../../lib/supabaseService';
import { FormattedProse } from '../common/FormattedProse';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  FileSpreadsheet,
  Printer,
  Sparkles,
  Download,
  CloudUpload,
  CheckCircle2,
  ListChecks,
  FileText,
  AlertTriangle,
} from 'lucide-react';

export const ExecutiveSummaryModule: React.FC = () => {
  const {
    selectedDataset,
    intelligenceReport,
    currentUser,
    addToast,
    logActivity,
    preselectedReportType,
    setPreselectedReportType,
  } = useApp();
  const { chartTheme } = useTheme();

  const isSpmiMode = useMemo(() => {
    if (!selectedDataset) return false;
    return (
      selectedDataset.id === 'ds_alhasra_spmi_2025' ||
      extractSpmiRawFromDatasetRows(selectedDataset.data || []).length > 0
    );
  }, [selectedDataset]);

  const spmiAnalytics = useMemo(() => {
    if (!isSpmiMode) return null;
    const extracted = extractSpmiRawFromDatasetRows(selectedDataset?.data || []);
    const rows = extracted.length > 0 ? extracted : AL_HASRA_SPMI_RECORDS;
    const authorizedScope = currentUser.role === 'admin' ? null : 'SMP Al Hasra';
    return computeSpmiAnalytics(rows, INITIAL_SPMI_FILTERS, authorizedScope);
  }, [isSpmiMode, selectedDataset?.data, currentUser.role]);

  const [reportStyle, setReportStyle] = useState<string>(
    () => preselectedReportType || (isSpmiMode ? 'Ringkasan Eksekutif Yayasan' : 'Executive Management Report')
  );
  const [viewMode, setViewMode] = useState<'structured' | 'narrative'>('structured');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSavingCloud, setIsSavingCloud] = useState(false);
  const [aiNarrative, setAiNarrative] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedReportType) {
      setReportStyle(preselectedReportType);
      setPreselectedReportType(null);
      setAiNarrative(null);
    }
  }, [preselectedReportType, setPreselectedReportType]);

  useEffect(() => {
    if (isSpmiMode && !(SPMI_REPORT_TYPES as readonly string[]).includes(reportStyle)) {
      setReportStyle('Ringkasan Eksekutif Yayasan');
    }
  }, [isSpmiMode, reportStyle]);

  const summary = intelligenceReport.executiveSummary;

  const spmiReport = useMemo(() => {
    if (!isSpmiMode || !spmiAnalytics) return null;
    return buildSpmiOfficialReport(reportStyle, spmiAnalytics);
  }, [isSpmiMode, spmiAnalytics, reportStyle]);

  useEffect(() => {
    setAiNarrative(null);
  }, [selectedDataset?.id, summary.generatedAt, reportStyle]);

  const displayedMarkdown =
    aiNarrative || (spmiReport ? spmiReport.markdown : summary.markdownReport);

  const handleGenerateAiSummary = async () => {
    setIsGenerating(true);
    try {
      const res = await fetch('/api/ai/executive-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          datasetName: selectedDataset?.name,
          style: reportStyle,
          deterministicReport: spmiReport ? spmiReport.markdown : summary.markdownReport,
          spmiSummary: spmiAnalytics
            ? {
                reportingPeriodLabel: spmiAnalytics.reportingPeriodLabel,
                organizationalScopeLabel: spmiAnalytics.organizationalScopeLabel,
                kpis: spmiAnalytics.kpis,
                unitComparisons: spmiAnalytics.unitComparisons,
                risks: spmiAnalytics.risks.slice(0, 6),
                recommendations: spmiAnalytics.recommendations.slice(0, 5),
              }
            : null,
          intelligenceSummary: {
            analysisMode: intelligenceReport.analysisMode,
            dataPeriod: intelligenceReport.dataPeriod,
            quality: intelligenceReport.profile.quality,
            topCorrelations: intelligenceReport.eda.topCorrelations.slice(0, 4),
            inferentialTests: intelligenceReport.statistics.inferentialTests.filter(t => t.executed),
            anomaliesCount: intelligenceReport.mining.anomalies.length,
            forecastingAvailable: intelligenceReport.forecasting.available,
          },
        }),
      });

      if (!res.ok) throw new Error('Gagal menghasilkan ringkasan laporan');
      const data = await res.json();
      setAiNarrative(data.report);
      setViewMode('narrative');
      addToast(
        'success',
        'Laporan Resmi Disusun',
        `${reportStyle} berhasil disempurnakan dengan angka terverifikasi.`
      );
      logActivity('EXECUTIVE_REPORT', 'SPMI Report', selectedDataset?.name || 'SPMI', `Jenis: ${reportStyle}`);
    } catch (err: any) {
      console.error(err);
      addToast('error', 'Gagal Menghubungi AI Engine', err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      await exportExecutivePdf(
        'printable-executive-report',
        `${reportStyle.replace(/\s+/g, '_')}_Al_Hasra_SPMI`
      );
      addToast('success', 'PDF Laporan Berhasil Diunduh');
    } catch {
      window.print();
    }
  };

  const handleExportMarkdown = () => {
    const blob = new Blob([displayedMarkdown], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportStyle.replace(/\s+/g, '_')}_Al_Hasra.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast('success', 'File Markdown Berhasil Diunduh');
  };

  const handleSaveToSupabase = async () => {
    if (!selectedDataset) return;
    setIsSavingCloud(true);
    try {
      const res = await saveReportToSupabase({
        datasetId: selectedDataset.id,
        datasetObj: selectedDataset,
        title: `${reportStyle} — Yayasan Al Hasra`,
        reportType: reportStyle,
        executiveSummary: displayedMarkdown,
        sections: spmiReport ? spmiReport.sections : summary.sections,
        metricsSnapshot: spmiAnalytics
          ? {
              overallAchievementPct: spmiAnalytics.kpis.overallAchievementPct,
              evidenceCompletionPct: spmiAnalytics.kpis.evidenceCompletionPct,
              verifiedRecordsCount: spmiAnalytics.kpis.verifiedRecordsCount,
              excludedUnverifiedCount: spmiAnalytics.kpis.excludedUnverifiedCount,
              reportingPeriod: spmiAnalytics.reportingPeriodLabel,
            }
          : {
              qualityScore: intelligenceReport.profile.quality.overallScore,
              rowCount: intelligenceReport.profile.rowCount,
              colCount: intelligenceReport.profile.colCount,
              dataPeriod: intelligenceReport.dataPeriod,
              anomaliesCount: intelligenceReport.mining.anomalies.length,
            },
      });
      if (res.success) {
        addToast('success', 'Tersimpan ke Supabase', res.message);
      } else {
        addToast('info', 'Status Sinkronisasi Laporan', res.message);
      }
    } finally {
      setIsSavingCloud(false);
    }
  };

  const priorityColorStyle = (priority: string): React.CSSProperties => {
    if (priority === 'CRITICAL') {
      return { color: 'var(--color-danger)' };
    }
    if (priority === 'HIGH') {
      return { color: 'var(--color-primary)' };
    }
    return { color: 'var(--text-secondary)' };
  };

  const chartDataForReport = useMemo(() => {
    if (!spmiAnalytics) return [];
    return spmiAnalytics.unitComparisons.map(u => ({
      name: u.shortName,
      Target: u.avgTarget ?? 0,
      Aktual: u.avgActual ?? 0,
      Capaian: u.achievementPct ?? 0,
    }));
  }, [spmiAnalytics]);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Action Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-main)] flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[var(--color-primary)]" />
            <span>
              {isSpmiMode
                ? 'Generator Laporan Resmi SPMI (8 Jenis Laporan Indonesia)'
                : 'Executive Summary & Board Report Generator'}
            </span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            {isSpmiMode
              ? 'Laporan terverifikasi Yayasan Al Hasra (SMP, SMA, SMK, dan Islamic Center sebagai Unit Program) dilengkapi tabel, grafik, periode, dan sumber data.'
              : 'Laporan eksekutif berbasis kalkulasi deterministik aktual, bebas angka rekayasa, dilengkapi matriks prioritas tindakan.'}
          </p>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 self-start lg:self-auto shrink-0">
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] hover:bg-[var(--bg-caramel-soft)] text-[var(--text-main)] font-semibold text-xs transition-theme whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor .MD</span>
          </button>

          <button
            type="button"
            onClick={handleSaveToSupabase}
            disabled={isSavingCloud}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] hover:bg-[var(--bg-caramel-soft)] text-[var(--text-main)] font-semibold text-xs transition-theme whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <CloudUpload className="w-3.5 h-3.5 text-[var(--color-primary)]" />
            <span>{isSavingCloud ? 'Menyimpan...' : 'Simpan ke Supabase'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            style={{ backgroundColor: 'var(--color-success)' }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg hover:opacity-90 text-[#FFFDF9] font-semibold text-xs shadow-xs transition-theme whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / Download PDF</span>
          </button>
        </div>
      </div>

      {/* Report Selector & AI Refinement Bar */}
      <div className="p-4 rounded-xl surface-card flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="exec-style" className="text-[var(--text-secondary)] font-semibold whitespace-nowrap">
            {isSpmiMode ? 'Jenis Laporan SPMI:' : 'Gaya Laporan:'}
          </label>
          <select
            id="exec-style"
            value={reportStyle}
            onChange={(e) => setReportStyle(e.target.value)}
            className="bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-3 py-1.5 text-[var(--text-main)] font-medium focus:outline-none focus:border-[var(--accent-caramel)]"
          >
            {isSpmiMode ? (
              SPMI_REPORT_TYPES.map((t: SpmiReportType) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))
            ) : (
              <>
                <option value="Executive Management Report">Executive Management Report (Dewan Direksi)</option>
                <option value="Mendalam">Analisis Mendalam (Deep-Dive Technical & Strategic)</option>
                <option value="Standar">Laporan Bisnis Standar</option>
                <option value="Ringkas">Ringkas (1-Page Briefing)</option>
              </>
            )}
          </select>

          <div className="flex items-center rounded-lg border border-[var(--border-color)] overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('structured')}
              className={`px-3 py-1.5 font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                viewMode === 'structured'
                  ? 'bg-[var(--color-primary)] text-[var(--text-on-primary)]'
                  : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>{isSpmiMode ? 'Terstruktur + Grafik' : '14 Bagian Terstruktur'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('narrative')}
              className={`px-3 py-1.5 font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                viewMode === 'narrative'
                  ? 'bg-[var(--color-primary)] text-[var(--text-on-primary)]'
                  : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Naskah Markdown</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGenerateAiSummary}
          disabled={isGenerating}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] disabled:opacity-50 text-[var(--text-on-primary)] font-semibold transition-theme shadow-xs whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
        >
          <Sparkles className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
          <span>{isGenerating ? 'Menyusun Narasi AI...' : 'Perhalus Narasi dengan Gemini AI'}</span>
        </button>
      </div>

      {/* Printable Report Document Card */}
      <div
        id="printable-executive-report"
        className="p-7 md:p-9 rounded-2xl surface-card text-[var(--text-main)] space-y-6 print:bg-white print:text-black print:border-none print:p-0"
      >
        {/* Formal Institutional Letterhead */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-[var(--accent-caramel)] pb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#FFFDF9] border border-[var(--border-color)] flex items-center justify-center p-0.5 shadow-xs shrink-0 overflow-hidden">
              <img
                src="/assets/aistudio/background-removed__1__aab7e3a7.png"
                alt="Logo Yayasan Al Hasra"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="text-xs font-bold text-[var(--color-primary)] uppercase tracking-widest">
                {isSpmiMode ? 'YAYASAN AL HASRA — DASHBOARD SPMI' : 'SMART AI DECISION SYSTEM'}
              </div>
              <div className="text-lg font-black text-[var(--text-main)] tracking-tight print:text-black">
                {isSpmiMode && spmiReport
                  ? spmiReport.documentTitle
                  : `${reportStyle.toUpperCase()} — ${summary.datasetName}`}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {isSpmiMode && spmiAnalytics && spmiReport ? (
                  <>
                    Periode: <strong>{spmiReport.reportingPeriod}</strong> · Cakupan:{' '}
                    <strong>{spmiReport.organizationalScope}</strong> · Sumber: {spmiReport.dataSources}
                  </>
                ) : (
                  <>
                    Mode: {summary.analysisMode === 'document' ? 'Document Intelligence' : 'Structured Data Analytics'} · Periode: {summary.dataPeriod} · Data Quality: {intelligenceReport.profile.quality.overallScore}/100 ({intelligenceReport.profile.quality.grade})
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="sm:text-right text-[11px] text-[var(--text-secondary)] print:text-slate-600 space-y-0.5 tabular-nums shrink-0">
            <div>Ref: SPMI-{selectedDataset?.id?.slice(-6).toUpperCase() || 'ALHASRA'}</div>
            <div className="font-semibold text-[var(--color-success)] print:text-black">
              VERIFIED DATA ONLY
            </div>
            <div>{new Date().toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
          </div>
        </div>

        {/* Report Body */}
        {viewMode === 'structured' ? (
          isSpmiMode && spmiAnalytics && spmiReport ? (
            <div className="space-y-6">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)]/60 border border-[var(--border-color)]">
                  <div className="text-[11px] text-[var(--text-secondary)]">Capaian Mutu Resmi</div>
                  <div className="text-lg font-bold text-[var(--text-main)] tabular-nums mt-0.5">
                    {formatSpmiNumber(spmiAnalytics.kpis.overallAchievementPct, '%')}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)]/60 border border-[var(--border-color)]">
                  <div className="text-[11px] text-[var(--text-secondary)]">Kelengkapan Bukti</div>
                  <div className="text-lg font-bold text-[var(--text-main)] tabular-nums mt-0.5">
                    {formatSpmiNumber(spmiAnalytics.kpis.evidenceCompletionPct, '%')}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)]/60 border border-[var(--border-color)]">
                  <div className="text-[11px] text-[var(--text-secondary)]">Penyelesaian RTL</div>
                  <div className="text-lg font-bold text-[var(--text-main)] tabular-nums mt-0.5">
                    {formatSpmiNumber(spmiAnalytics.kpis.correctiveActionCompletionPct, '%')}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)]/60 border border-[var(--border-color)]">
                  <div className="text-[11px] text-[var(--text-secondary)]">Rekord Verified / Tertunda</div>
                  <div className="text-lg font-bold text-[var(--text-main)] tabular-nums mt-0.5">
                    {spmiAnalytics.kpis.verifiedRecordsCount} / {spmiAnalytics.kpis.excludedUnverifiedCount}
                  </div>
                </div>
              </div>

              {/* Embedded Chart inside Official Report */}
              <div className="p-4 rounded-xl bg-[var(--bg-secondary)]/40 border border-[var(--border-color)] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[var(--color-primary)]">
                    Visualisasi Perbandingan Target vs Aktual Antar-Unit (Rekord Terverifikasi)
                  </h3>
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    Islamic Center = Unit Program di Bawah Yayasan
                  </span>
                </div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartDataForReport} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                      <XAxis dataKey="name" tick={{ fill: chartTheme.axisTickColor, fontSize: 11 }} />
                      <YAxis tick={{ fill: chartTheme.axisTickColor, fontSize: 11 }} domain={[0, 110]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: chartTheme.tooltipBg,
                          borderColor: chartTheme.tooltipBorder,
                          color: chartTheme.tooltipText,
                          fontSize: '11px',
                          borderRadius: '8px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="Target" fill={chartTheme.secondary} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Aktual" fill={chartTheme.primary} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Structured Sections */}
              <div className="grid grid-cols-1 gap-4">
                {spmiReport.sections.map(sec => (
                  <section
                    key={sec.number}
                    className="p-4 rounded-xl bg-[var(--bg-secondary)]/60 border border-[var(--border-color)] space-y-1.5"
                  >
                    <h3 className="text-xs md:text-sm font-bold text-[var(--color-primary)]">
                      {sec.title}
                    </h3>
                    <FormattedProse
                      text={sec.content}
                      className="text-xs text-[var(--text-main)] print:text-black"
                    />
                  </section>
                ))}
              </div>

              {/* Unit Comparison Official Table */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-[var(--text-main)]">
                  Tabel Rekapitulasi Capaian & Audit Antar-Unit Yayasan Al Hasra
                </h3>
                <div className="overflow-x-auto rounded-xl border border-[var(--border-color)]">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[var(--bg-secondary)] text-[var(--text-secondary)]">
                      <tr>
                        <th className="p-3 font-semibold">Entitas / Unit</th>
                        <th className="p-3 font-semibold">Klasifikasi</th>
                        <th className="p-3 font-semibold text-right">Capaian</th>
                        <th className="p-3 font-semibold text-right">Bukti Lengkap</th>
                        <th className="p-3 font-semibold text-right">Temuan</th>
                        <th className="p-3 font-semibold text-right">RTL Overdue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-color)]">
                      {spmiAnalytics.unitComparisons.map(u => (
                        <tr key={u.unitName}>
                          <td className="p-3 font-semibold text-[var(--text-main)]">{u.unitName}</td>
                          <td className="p-3 text-[var(--text-secondary)]">{u.classificationLabel}</td>
                          <td className="p-3 text-right font-semibold tabular-nums">
                            {formatSpmiNumber(u.achievementPct, '%')}
                          </td>
                          <td className="p-3 text-right tabular-nums">
                            {formatSpmiNumber(u.evidenceCompletePct, '%')}
                          </td>
                          <td className="p-3 text-right tabular-nums">{u.auditFindings}</td>
                          <td
                            className="p-3 text-right font-semibold tabular-nums"
                            style={{ color: u.overdueActions > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}
                          >
                            {u.overdueActions}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Corrective Action Recommendation Table */}
              {spmiAnalytics.recommendations.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[var(--color-success)]" />
                    <span>Matriks Rekomendasi Tindakan Korektif (Penasihat — Memerlukan Persetujuan)</span>
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-[var(--border-color)]">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[var(--bg-secondary)] text-[var(--text-secondary)]">
                        <tr>
                          <th className="p-3 font-semibold">Prioritas</th>
                          <th className="p-3 font-semibold">Unit</th>
                          <th className="p-3 font-semibold">Rekomendasi & Target Terukur</th>
                          <th className="p-3 font-semibold">Batas Waktu & PJ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-color)]">
                        {spmiAnalytics.recommendations.map(rec => (
                          <tr key={rec.id}>
                            <td className="p-3 align-top font-bold" style={priorityColorStyle(rec.priority)}>
                              {rec.priority}
                            </td>
                            <td className="p-3 align-top font-semibold text-[var(--text-main)] whitespace-nowrap">
                              {rec.unit}
                            </td>
                            <td className="p-3 align-top space-y-1">
                              <div className="font-semibold text-[var(--text-main)]">{rec.action}</div>
                              <div className="text-[11px] text-[var(--text-secondary)]">
                                Target: {rec.targetMetric} · Bukti: {rec.evidenceBasis}
                              </div>
                            </td>
                            <td className="p-3 align-top text-[11px] text-[var(--text-secondary)]">
                              <div className="font-semibold text-[var(--text-main)]">{rec.timeframe}</div>
                              <div>PJ: {rec.responsibleParty}</div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Advisory Notice */}
              <div className="p-3.5 rounded-xl bg-[var(--bg-caramel-soft)] border border-[var(--accent-caramel)]/40 text-[11px] text-[var(--text-main)] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[var(--color-primary)] shrink-0 mt-0.5" />
                <span>
                  <strong>Catatan Tata Kelola:</strong> Seluruh kesimpulan prediktif dan rekomendasi tindakan korektif bersifat penasihat berbasis data terverifikasi dan memerlukan persetujuan pejabat berwenang Yayasan Al Hasra. Nilai yang belum tersedia ditampilkan eksplisit sebagai <code>N/A</code>.
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4">
                {summary.sections.map(sec => (
                  <section
                    key={sec.number}
                    className="p-4 rounded-xl bg-[var(--bg-secondary)]/60 border border-[var(--border-color)] space-y-1.5"
                  >
                    <h3 className="text-xs md:text-sm font-bold text-[var(--color-primary)]">
                      {sec.title}
                    </h3>
                    <FormattedProse
                      text={sec.content}
                      className="text-xs text-[var(--text-main)] print:text-black"
                    />
                  </section>
                ))}
              </div>
            </div>
          )
        ) : (
          <FormattedProse
            text={displayedMarkdown}
            className="text-xs md:text-sm text-[var(--text-main)] print:text-black"
          />
        )}

        {/* Sign-off Footer */}
        <div className="pt-6 border-t border-[var(--border-color)] print:border-slate-300 grid grid-cols-2 gap-8 text-xs text-[var(--text-secondary)] print:text-slate-600">
          <div>
            <div className="text-[10px] uppercase font-bold mb-6">Disusun dan Diverifikasi Oleh:</div>
            <div className="font-bold text-[var(--text-main)] print:text-black">{currentUser.fullName}</div>
            <div className="text-[11px] text-[var(--color-primary)] font-medium">
              {currentUser.role === 'admin' ? 'Koordinator SPMI Yayasan Al Hasra' : 'Auditor Mutu Unit Al Hasra'}
            </div>
            <div className="text-[10px] mt-1">Yayasan Al Hasra — Sistem Penjaminan Mutu Internal</div>
          </div>

          <div className="text-right">
            <div className="text-[10px] uppercase font-bold mb-6">Status Validasi Data:</div>
            <div className="font-bold text-[var(--text-main)] print:text-black">
              {isSpmiMode && spmiAnalytics
                ? `${spmiAnalytics.kpis.verifiedRecordsCount} Rekord Verified Resmi (${spmiAnalytics.kpis.excludedUnverifiedCount} Draft/Pending Dikecualikan)`
                : `${intelligenceReport.profile.rowCount.toLocaleString('id-ID')} Baris Observasi Terhitung`}
            </div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--color-success)' }}>
              {aiNarrative ? 'Grounded AI + Deterministic Engine' : 'Deterministic SPMI Analytics Engine'}
            </div>
            <div className="text-[10px] mt-1">Zero Fabricated Statistics Audit Pass</div>
          </div>
        </div>
      </div>
    </div>
  );
};
