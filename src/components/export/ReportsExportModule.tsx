import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { exportToCsv, exportToExcel } from '../../utils/exportUtils';
import { SPMI_REPORT_TEMPLATES, SpmiReportType } from '../../utils/spmiReports';
import { extractSpmiRawFromDatasetRows } from '../../utils/spmiAnalytics';
import {
  FileText,
  Download,
  FileSpreadsheet,
  FileCode,
  Image,
  CheckCircle2,
  Database,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';

export const ReportsExportModule: React.FC = () => {
  const {
    selectedDataset,
    currentStats,
    addToast,
    setCurrentView,
    setPreselectedReportType,
  } = useApp();

  const isSpmiMode = useMemo(() => {
    if (!selectedDataset) return false;
    return (
      selectedDataset.id === 'ds_alhasra_spmi_2025' ||
      extractSpmiRawFromDatasetRows(selectedDataset.data || []).length > 0
    );
  }, [selectedDataset]);

  const handleOpenReportTemplate = (reportType: SpmiReportType) => {
    setPreselectedReportType(reportType);
    setCurrentView('summary');
    addToast('info', `Membuka ${reportType}`, 'Dokumen terverifikasi siap dicetak atau disimpan.');
  };

  const handleExportCsv = () => {
    if (!selectedDataset?.data) return;
    exportToCsv(selectedDataset.data, `${selectedDataset.name}.csv`);
    addToast('success', 'CSV Berhasil Diunduh');
  };

  const handleExportExcel = () => {
    if (!selectedDataset?.data) return;
    exportToExcel(selectedDataset.data, 'SPMI_Data', `${selectedDataset.name}.xlsx`);
    addToast('success', 'Excel Berhasil Diunduh');
  };

  const handleExportPdf = () => {
    setPreselectedReportType(isSpmiMode ? 'Ringkasan Eksekutif Yayasan' : null);
    setCurrentView('summary');
    addToast('info', 'Membuka Template PDF Laporan Resmi');
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[var(--text-main)] flex items-center gap-2">
          <FileText className="w-5 h-5 text-[var(--color-primary)]" />
          <span>Pusat Laporan Resmi SPMI &amp; Ekspor Data</span>
        </h1>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Pilih salah satu dari 8 format laporan resmi Bahasa Indonesia Yayasan Al Hasra atau ekspor dataset terverifikasi ke PDF, Excel, CSV, dan PNG.
        </p>
      </div>

      {/* Dataset Selection Summary */}
      <div className="p-4 rounded-xl surface-card flex flex-wrap items-center justify-between text-xs gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="p-2 rounded-lg text-[var(--color-primary)] shrink-0"
            style={{ backgroundColor: 'var(--bg-primary-soft)' }}
          >
            <Database className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-[var(--text-main)] truncate">{selectedDataset?.name}</div>
            <div className="text-[var(--text-secondary)] text-[11px] tabular-nums">
              {selectedDataset?.data?.length || 0} Baris Observasi · {currentStats.colCount} Kolom · Sumber Tervalidasi
            </div>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-success)] shrink-0">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Siap Didistribusikan (Verified Gate)</span>
        </span>
      </div>

      {/* 8 Official Indonesian SPMI Report Types */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--text-main)]">
            8 Jenis Laporan Resmi Al Hasra SPMI Digital (Bahasa Indonesia)
          </h2>
          <span className="text-[11px] text-[var(--text-secondary)]">
            Dilengkapi tabel, grafik target vs aktual, periode pelaporan, sumber data, dan rekomendasi penasihat
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {SPMI_REPORT_TEMPLATES.map(tpl => (
            <button
              key={tpl.type}
              type="button"
              onClick={() => handleOpenReportTemplate(tpl.type)}
              className="p-4 rounded-xl surface-card hover:border-[var(--accent-caramel)] hover:bg-[var(--bg-caramel-soft)]/50 transition-theme text-left flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-[var(--color-primary)] uppercase tracking-wide">
                  <span>{tpl.cadence}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </div>
                <div className="text-xs font-bold text-[var(--text-main)] leading-snug">
                  {tpl.type}
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  {tpl.subtitle}
                </p>
              </div>
              <div className="text-[10px] text-[var(--text-secondary)] pt-2 border-t border-[var(--border-color)]">
                Sasaran: <span className="font-semibold text-[var(--text-main)]">{tpl.audience}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* 4 Core Export Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* PDF Executive Report */}
        <div className="p-6 rounded-2xl surface-card hover:border-[var(--accent-caramel)] space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div
              className="w-12 h-12 rounded-xl border border-[var(--border-color)] flex items-center justify-center"
              style={{ backgroundColor: 'var(--bg-danger-soft)', color: 'var(--color-danger)' }}
            >
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-main)]">
                Laporan Resmi SPMI / Eksekutif PDF
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                Dokumen formal standar Yayasan Al Hasra mencakup tabel perbandingan antar-unit, grafik capaian, temuan audit, RTL overdue, dan rekomendasi strategis.
              </p>
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] space-y-1">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--color-success)' }} />
                <span>Mendukung 8 Jenis Laporan Resmi Bahasa Indonesia</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--color-success)' }} />
                <span>Hanya Menghitung Rekord Terverifikasi (Zero Fabricated Numbers)</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            style={{ backgroundColor: 'var(--color-danger)' }}
            className="w-full py-2.5 rounded-lg hover:opacity-90 text-[#FFFDF9] font-semibold text-xs transition-theme flex items-center justify-center gap-2 shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Buka Generator &amp; Unduh PDF</span>
          </button>
        </div>

        {/* Excel (.XLSX) */}
        <div className="p-6 rounded-2xl surface-card hover:border-[var(--accent-caramel)] space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div
              className="w-12 h-12 rounded-xl border border-[var(--border-color)] flex items-center justify-center"
              style={{ backgroundColor: 'var(--bg-success-soft)', color: 'var(--color-success)' }}
            >
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-main)]">Spreadsheet Excel (.XLSX)</h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                Ekspor seluruh baris data aktual dan ringkasan indikator mutu ke dalam format Microsoft Excel (.xlsx) dengan header terformat.
              </p>
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] space-y-1">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--color-success)' }} />
                <span>Kompatibel dengan Excel, Google Sheets, dan Audit Kerja</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--color-success)' }} />
                <span>Preservasi Tipe Data Numerik &amp; Tanggal</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            style={{ backgroundColor: 'var(--color-success)' }}
            className="w-full py-2.5 rounded-lg hover:opacity-90 text-[#FFFDF9] font-semibold text-xs transition-theme flex items-center justify-center gap-2 shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Unduh File Excel (.xlsx)</span>
          </button>
        </div>

        {/* CSV Format */}
        <div className="p-6 rounded-2xl surface-card hover:border-[var(--accent-caramel)] space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div
              className="w-12 h-12 rounded-xl border border-[var(--border-color)] flex items-center justify-center"
              style={{ backgroundColor: 'var(--bg-caramel-soft)', color: 'var(--accent-caramel)' }}
            >
              <FileCode className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-main)]">
                Comma-Separated Values (CSV)
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                Format standar raw data dengan encoding UTF-8 BOM, ideal untuk arsip database Supabase, audit eksternal, dan olah data lanjutan.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="w-full py-2.5 rounded-lg bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--text-on-primary)] font-semibold text-xs transition-theme flex items-center justify-center gap-2 shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Unduh File CSV (.csv)</span>
          </button>
        </div>

        {/* PNG Chart Snapshot */}
        <div className="p-6 rounded-2xl surface-card hover:border-[var(--accent-caramel)] space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div
              className="w-12 h-12 rounded-xl border border-[var(--border-color)] flex items-center justify-center text-[var(--color-primary)]"
              style={{ backgroundColor: 'var(--bg-primary-soft)' }}
            >
              <Image className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-main)]">
                Visualisasi Grafik (High-Res PNG)
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                Tangkapan visual resolusi tinggi (2x Retina) langsung dari modul Data Visualization, siap disematkan ke bahan Rapat Tinjauan Manajemen.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCurrentView('visualization')}
            className="w-full py-2.5 rounded-lg bg-[var(--bg-secondary)] hover:bg-[var(--bg-caramel-soft)] text-[var(--text-main)] border border-[var(--border-color)] font-semibold text-xs transition-theme flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Buka Modul Visualisasi &amp; Download PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
};
