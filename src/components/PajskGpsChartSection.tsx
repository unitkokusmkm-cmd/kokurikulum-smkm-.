import { useMemo, useState } from 'react';
import {
  Award,
  Check,
  Download,
  Eye,
  Flame,
  Pencil,
  Plus,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import pajskSportsBackdrop from '../assets/images/pajsk_sports_backdrop_1797219917316.jpg';
import {
  DEFAULT_PAJSK_GPS_SCORES,
  SCHOOL_FULL_NAME,
} from '../constants/kokurikulumData';
import type { PajskGpsTrend } from '../types';
import type { PdfPreviewSource } from './PdfPreviewModal';
import { buildPajskGpsTrendPdf, pdfDocToBytes } from '../utils/pdfGenerator';

interface PajskGpsChartSectionProps {
  gpsTrends: PajskGpsTrend[];
  canEdit: boolean;
  onSaveGpsTrend: (
    entry: Omit<PajskGpsTrend, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteGpsTrend: (id: string) => Promise<void>;
  onOpenPdfPreview: (preview: PdfPreviewSource) => void;
}

export interface ChartYearPoint {
  year: number;
  gpsScore: number | null;
  catatan: string;
  isManual: boolean;
  persistedId: string | null;
  isBaselineDefault: boolean;
  deltaFromPrev: number | null;
}

const BAR_GRADIENT_IDS = [
  'gpsGradSky',
  'gpsGradEmerald',
  'gpsGradAmber',
  'gpsGradRoyal',
  'gpsGradCoral',
  'gpsGradViolet',
];

const BAR_ACCENT_BADGES = [
  'bg-sky-50 border-sky-200 text-sky-900',
  'bg-emerald-50 border-emerald-200 text-emerald-900',
  'bg-amber-50 border-amber-200 text-amber-900',
  'bg-blue-50 border-blue-200 text-[#0B3B8C]',
  'bg-rose-50 border-rose-200 text-rose-900',
  'bg-violet-50 border-violet-200 text-violet-900',
];

export function PajskGpsChartSection({
  gpsTrends,
  canEdit,
  onSaveGpsTrend,
  onDeleteGpsTrend,
  onOpenPdfPreview,
}: PajskGpsChartSectionProps) {
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formYear, setFormYear] = useState<string>('2027');
  const [formScore, setFormScore] = useState<string>('');
  const [formCatatan, setFormCatatan] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  // Merge 2023-2026 baseline + 2027 slot + Firestore persisted entries (2027 & onward)
  const chartPoints = useMemo<ChartYearPoint[]>(() => {
    const byYear = new Map<number, ChartYearPoint>();

    for (const base of DEFAULT_PAJSK_GPS_SCORES) {
      byYear.set(base.year, {
        year: base.year,
        gpsScore: base.gpsScore,
        catatan: base.catatan,
        isManual: false,
        persistedId: null,
        isBaselineDefault: true,
        deltaFromPrev: null,
      });
    }

    // Ensure 2027 slot always appears on the 2023-2027 chart
    byYear.set(2027, {
      year: 2027,
      gpsScore: null,
      catatan: 'Pengisian GPS secara manual oleh penyelaras/pentadbir',
      isManual: true,
      persistedId: null,
      isBaselineDefault: false,
      deltaFromPrev: null,
    });

    for (const saved of gpsTrends) {
      byYear.set(saved.year, {
        year: saved.year,
        gpsScore: Number(saved.gpsScore),
        catatan: saved.catatan || '',
        isManual: saved.isManual,
        persistedId: saved.id,
        isBaselineDefault: false,
        deltaFromPrev: null,
      });
    }

    const sorted = Array.from(byYear.values()).sort((a, b) => a.year - b.year);
    let lastValidScore: number | null = null;
    return sorted.map((pt) => {
      let delta: number | null = null;
      if (pt.gpsScore !== null && lastValidScore !== null) {
        delta = Math.round((pt.gpsScore - lastValidScore) * 100) / 100;
      }
      if (pt.gpsScore !== null) {
        lastValidScore = pt.gpsScore;
      }
      return {
        ...pt,
        deltaFromPrev: delta,
      };
    });
  }, [gpsTrends]);

  const filledPoints = useMemo(
    () => chartPoints.filter((p): p is ChartYearPoint & { gpsScore: number } => p.gpsScore !== null),
    [chartPoints]
  );

  const latestFilled = filledPoints[filledPoints.length - 1] ?? null;
  const firstFilled = filledPoints[0] ?? null;
  const totalImprovement =
    firstFilled && latestFilled && filledPoints.length >= 2
      ? Math.round((firstFilled.gpsScore - latestFilled.gpsScore) * 100) / 100
      : null;

  const year2027Point = chartPoints.find((p) => p.year === 2027) ?? null;
  const maxYearInChart = chartPoints[chartPoints.length - 1]?.year ?? 2027;
  const nextManualYear =
    year2027Point?.gpsScore === null ? 2027 : Math.min(2050, maxYearInChart + 1);

  // Y-axis inverted scale calculation (Lower GPS = Higher Excellence)
  const scaleConfig = useMemo(() => {
    const scores = filledPoints.map((p) => p.gpsScore);
    const rawMin = scores.length > 0 ? Math.min(...scores) : 1.9;
    const rawMax = scores.length > 0 ? Math.max(...scores) : 2.02;

    let axisBest = Math.max(0, Math.floor((rawMin - 0.12) * 10) / 10);
    let axisWorst = Math.min(5, Math.ceil((rawMax + 0.14) * 10) / 10);

    if (axisWorst - axisBest < 0.4) {
      axisBest = Math.max(0, Math.round((axisBest - 0.1) * 10) / 10);
      axisWorst = Math.min(5, Math.round((axisBest + 0.5) * 10) / 10);
    }

    const span = axisWorst - axisBest;
    const step = span > 2.2 ? 0.5 : span > 0.9 ? 0.2 : 0.1;
    const ticks: number[] = [];
    for (
      let v = Math.round(axisBest * 100) / 100;
      v <= axisWorst + 0.001;
      v = Math.round((v + step) * 100) / 100
    ) {
      ticks.push(v);
    }

    return { axisBest, axisWorst, ticks };
  }, [filledPoints]);

  // SVG Layout Coordinates
  const svgW = Math.max(760, chartPoints.length * 145);
  const svgH = 310;
  const padLeft = 64;
  const padRight = 32;
  const padTop = 34;
  const padBottom = 52;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;
  const plotBottom = padTop + plotH;

  const yForScore = (score: number): number => {
    const ratio =
      (scaleConfig.axisWorst - score) /
      Math.max(0.01, scaleConfig.axisWorst - scaleConfig.axisBest);
    return plotBottom - Math.min(1, Math.max(0.06, ratio)) * plotH;
  };

  const colStep = plotW / Math.max(1, chartPoints.length);
  const barW = Math.min(72, colStep * 0.52);

  // Build smooth path through filled points
  const trendLinePoints = chartPoints
    .map((pt, idx) => {
      if (pt.gpsScore === null) return null;
      const cx = padLeft + colStep * idx + colStep / 2;
      const cy = yForScore(pt.gpsScore);
      return { year: pt.year, cx, cy, score: pt.gpsScore };
    })
    .filter((v): v is { year: number; cx: number; cy: number; score: number } => v !== null);

  const smoothLinePath = useMemo(() => {
    if (trendLinePoints.length === 0) return '';
    if (trendLinePoints.length === 1) {
      return `M ${trendLinePoints[0].cx} ${trendLinePoints[0].cy}`;
    }
    let d = `M ${trendLinePoints[0].cx} ${trendLinePoints[0].cy}`;
    for (let i = 1; i < trendLinePoints.length; i += 1) {
      const prev = trendLinePoints[i - 1];
      const curr = trendLinePoints[i];
      const midX = (prev.cx + curr.cx) / 2;
      d += ` C ${midX} ${prev.cy}, ${midX} ${curr.cy}, ${curr.cx} ${curr.cy}`;
    }
    return d;
  }, [trendLinePoints]);

  const activeDetailPoint = useMemo(() => {
    if (hoveredYear !== null) {
      return chartPoints.find((p) => p.year === hoveredYear) ?? latestFilled;
    }
    return latestFilled ?? chartPoints[0] ?? null;
  }, [hoveredYear, chartPoints, latestFilled]);

  const openManualForm = (targetYear?: number) => {
    const yr = targetYear ?? nextManualYear;
    const existing = chartPoints.find((p) => p.year === yr);
    setFormYear(String(yr));
    setFormScore(
      existing?.gpsScore !== null && existing?.gpsScore !== undefined
        ? existing.gpsScore.toFixed(2)
        : ''
    );
    setFormCatatan(
      existing && existing.gpsScore !== null
        ? existing.catatan
        : `Keputusan / Sasaran GPS PAJSK Tahun ${yr}`
    );
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setFormError(null);

    const parsedYear = Number(formYear);
    if (!Number.isInteger(parsedYear) || parsedYear < 2023 || parsedYear > 2050) {
      setFormError('Tahun mestilah nombor bulat antara 2023 hingga 2050.');
      return;
    }

    const parsedScore = Number(formScore.replace(',', '.'));
    if (!formScore.trim() || !Number.isFinite(parsedScore) || parsedScore < 0 || parsedScore > 5) {
      setFormError('Sila masukkan nilai GPS yang sah (antara 0.00 hingga 5.00, cth: 1.85).');
      return;
    }

    const roundedScore = Math.round(parsedScore * 100) / 100;
    const docId = `gps_${parsedYear}`;
    const alreadyPersisted = gpsTrends.some((t) => t.id === docId || t.year === parsedYear);
    const existingDoc = gpsTrends.find((t) => t.id === docId || t.year === parsedYear);

    setSaving(true);
    try {
      await onSaveGpsTrend(
        {
          id: existingDoc?.id ?? docId,
          year: parsedYear,
          gpsScore: roundedScore,
          catatan:
            formCatatan.trim() ||
            `Pengisian manual pencapaian GPS PAJSK Tahun ${parsedYear}`,
          isManual: parsedYear >= 2027,
        },
        !alreadyPersisted
      );
      setIsFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan nilai GPS PAJSK.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    if (!canEdit) return;
    setDeletingId(id);
    try {
      await onDeleteGpsTrend(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handlePdfAction = async (mode: 'preview' | 'download') => {
    setPdfBusy(true);
    try {
      const doc = await buildPajskGpsTrendPdf(
        chartPoints.map((p) => ({
          year: p.year,
          gpsScore: p.gpsScore,
          catatan: p.catatan,
          isManual: p.isManual,
          deltaFromPrev: p.deltaFromPrev,
        }))
      );
      if (mode === 'download') {
        doc.save('graf-pencapaian-gps-pajsk-smk-mergong.pdf');
      } else {
        onOpenPdfPreview({
          title: 'Graf Pencapaian Semasa Keputusan PAJSK (2023–2027+)',
          subtitle: SCHOOL_FULL_NAME,
          fileName: 'graf-pencapaian-gps-pajsk-smk-mergong.pdf',
          source: pdfDocToBytes(doc),
        });
      }
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <section className="relative overflow-hidden rounded-2xl border border-orange-200 shadow-lg">
      {/* Sports Stadium Cheerful Backdrop */}
      <img
        src={pajskSportsBackdrop}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-bottom select-none pointer-events-none"
      />
      {/* Warm Light Peach Daylight Scrim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-[#FFF4EB]/76 via-[#FFE8D6]/58 to-[#FFF7ED]/70"
      />
      {/* Top Sports-House Multi-Color Accent Bar */}
      <div
        aria-hidden="true"
        className="relative h-2 w-full bg-gradient-to-r from-[#0B3B8C] via-emerald-500 via-[#F5C400] to-[#C8102E]"
      />

      <div className="relative p-5 sm:p-6 space-y-5">
        {/* Chart Header & Actions */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#0B3B8C] text-white text-xs font-extrabold tracking-wide shadow-sm">
              <Trophy className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>PRESTASI PAJSK SMK MERGONG</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Graf Pencapaian Semasa Keputusan PAJSK (2023 – {maxYearInChart})
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 font-medium">
              Prestasi Gred Purata Sekolah (GPS) PAJSK. Nilai GPS lebih rendah menandakan pencapaian yang lebih cemerlang. Tahun 2027 dan seterusnya diisi secara manual.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={pdfBusy}
              onClick={() => void handlePdfAction('preview')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white/95 hover:bg-white text-slate-900 border border-orange-200 rounded-lg shadow-xs cursor-pointer disabled:opacity-60"
            >
              <Eye className="w-3.5 h-3.5 text-[#0B3B8C]" />
              <span>{pdfBusy ? 'Menjana...' : 'Paparan PDF Graf'}</span>
            </button>

            <button
              type="button"
              disabled={pdfBusy}
              onClick={() => void handlePdfAction('download')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#0B3B8C] hover:bg-[#082B66] text-white rounded-lg shadow-xs cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>Muat Turun PDF</span>
            </button>

            {canEdit && (
              <button
                type="button"
                onClick={() => openManualForm(nextManualYear)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {year2027Point?.gpsScore === null
                    ? 'Isi GPS 2027 (Manual)'
                    : 'Isi / Tambah Tahun'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Clean Summary KPI Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white/92 backdrop-blur-sm border border-orange-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                GPS Terbaik &amp; Terkini ({latestFilled?.year ?? 2026})
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#0B3B8C] mt-0.5">
                {latestFilled ? latestFilled.gpsScore.toFixed(2) : '-'}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-sky-100 text-[#0B3B8C] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white/92 backdrop-blur-sm border border-emerald-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Lonjakan Prestasi (2023–{latestFilled?.year ?? 2026})
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                {totalImprovement !== null
                  ? totalImprovement >= 0
                    ? `-${totalImprovement.toFixed(2)} GPS`
                    : `+${Math.abs(totalImprovement).toFixed(2)} GPS`
                  : '-'}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white/92 backdrop-blur-sm border border-orange-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Status Tahun 2027 &amp; Seterusnya
              </p>
              <p className="text-sm font-bold text-orange-800 mt-1">
                {year2027Point?.gpsScore !== null && year2027Point
                  ? `GPS 2027: ${year2027Point.gpsScore.toFixed(2)} (Manual)`
                  : 'Menunggu Pengisian Manual'}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Owner Manual Entry Inline Form */}
        {canEdit && isFormOpen && (
          <form
            onSubmit={handleSaveManual}
            className="bg-white/96 backdrop-blur-md border-2 border-emerald-400 rounded-xl p-4 sm:p-5 shadow-lg space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Pengisian Manual Keputusan GPS PAJSK (2027 &amp; Seterusnya)
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Masukkan tahun dan skor GPS PAJSK untuk memaparkan pencapaian terkini pada graf.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup borang GPS manual"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3 py-2">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tahun PAJSK
                </label>
                <input
                  type="number"
                  min={2023}
                  max={2050}
                  step={1}
                  required
                  value={formYear}
                  onChange={(e) => setFormYear(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nilai GPS (cth: 1.85)
                </label>
                <input
                  type="number"
                  min={0}
                  max={5}
                  step={0.01}
                  required
                  placeholder="1.85"
                  value={formScore}
                  onChange={(e) => setFormScore(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Ringkas (Pilihan)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={formCatatan}
                  onChange={(e) => setFormCatatan(e.target.value)}
                  placeholder="Cth: Sasaran / Pencapaian Rasmi PAJSK Tahun 2027"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-slate-500 font-medium">Pilih pantas tahun:</span>
                {[2027, 2028, 2029, 2030].map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => openManualForm(yr)}
                    className={`px-2.5 py-1 rounded-md font-mono font-semibold cursor-pointer transition-colors ${
                      Number(formYear) === yr
                        ? 'bg-[#0B3B8C] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {yr}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <Check className="w-4 h-4" />
                  <span>{saving ? 'Menyimpan...' : 'Simpan GPS ke Graf'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Warm Light Peach Sports Analytics SVG Chart Panel */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#FFF6EE]/95 via-[#FFEAD8]/93 to-[#FFE0C8]/92 backdrop-blur-md border border-orange-200 rounded-2xl p-4 sm:p-5 shadow-lg space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-800">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="w-3 h-3 rounded-xs bg-gradient-to-t from-[#0B3B8C] to-emerald-500 inline-block" />
                <span>Skor GPS Tahunan</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="w-4 h-0.5 bg-orange-600 inline-block" />
                <span>Garis Trend Peningkatan (Cemerlang ↑)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="w-3 h-3 rounded-xs border-2 border-dashed border-orange-500 bg-white inline-block" />
                <span>Slot Manual (2027+)</span>
              </span>
            </div>

            {activeDetailPoint && (
              <div className="text-xs font-medium text-slate-800 bg-white/90 border border-orange-200 rounded-lg px-3 py-1.5 font-mono tabular-nums shadow-xs">
                {activeDetailPoint.gpsScore !== null ? (
                  <>
                    <span className="font-bold text-[#0B3B8C]">
                      Tahun {activeDetailPoint.year}: GPS {activeDetailPoint.gpsScore.toFixed(2)}
                    </span>
                    {activeDetailPoint.deltaFromPrev !== null && (
                      <span
                        className={`ml-2 font-semibold ${
                          activeDetailPoint.deltaFromPrev <= 0
                            ? 'text-emerald-700'
                            : 'text-orange-700'
                        }`}
                      >
                        ({activeDetailPoint.deltaFromPrev <= 0 ? 'Naik ' : '+'}
                        {Math.abs(activeDetailPoint.deltaFromPrev).toFixed(2)})
                      </span>
                    )}
                  </>
                ) : (
                  <span className="font-bold text-orange-800">
                    Tahun {activeDetailPoint.year}: Pengisian Manual Diperlukan
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="w-full overflow-x-auto pb-1">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              role="img"
              aria-label="Graf Pencapaian Semasa Keputusan PAJSK 2023 hingga 2027"
              className="w-full min-w-[600px] h-auto select-none"
            >
              <defs>
                <linearGradient id="gpsGradSky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="100%" stopColor="#0B3B8C" />
                </linearGradient>
                <linearGradient id="gpsGradEmerald" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#34D399" />
                  <stop offset="100%" stopColor="#047857" />
                </linearGradient>
                <linearGradient id="gpsGradAmber" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FBBF24" />
                  <stop offset="100%" stopColor="#D97706" />
                </linearGradient>
                <linearGradient id="gpsGradRoyal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2DD4BF" />
                  <stop offset="100%" stopColor="#0F766E" />
                </linearGradient>
                <linearGradient id="gpsGradCoral" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FB7185" />
                  <stop offset="100%" stopColor="#BE123C" />
                </linearGradient>
                <linearGradient id="gpsGradViolet" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#A78BFA" />
                  <stop offset="100%" stopColor="#6D28D9" />
                </linearGradient>
              </defs>

              {/* Subtle Vertical Track Lanes Behind Columns */}
              {chartPoints.map((pt, idx) => {
                const laneX = padLeft + colStep * idx + 8;
                return (
                  <rect
                    key={`lane_${pt.year}`}
                    x={laneX}
                    y={padTop - 4}
                    width={Math.max(20, colStep - 16)}
                    height={plotH + 4}
                    rx={10}
                    fill={
                      hoveredYear === pt.year
                        ? 'rgba(255, 255, 255, 0.72)'
                        : 'rgba(255, 255, 255, 0.38)'
                    }
                    stroke="rgba(251, 146, 60, 0.22)"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Axis Directional Label */}
              <text
                x={14}
                y={padTop - 12}
                className="fill-emerald-700 text-[10px] font-bold"
              >
                ↑ Lebih Cemerlang
              </text>

              {/* Horizontal Gridlines & Y-Axis Ticks */}
              {scaleConfig.ticks.map((tick) => {
                const yPos = yForScore(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={yPos}
                      x2={svgW - padRight}
                      y2={yPos}
                      stroke="rgba(194, 65, 12, 0.14)"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 10}
                      y={yPos + 4}
                      textAnchor="end"
                      className="fill-slate-700 text-[11px] font-mono font-semibold"
                    >
                      {tick.toFixed(2)}
                    </text>
                  </g>
                );
              })}

              {/* Baseline */}
              <line
                x1={padLeft}
                y1={plotBottom}
                x2={svgW - padRight}
                y2={plotBottom}
                stroke="rgba(154, 52, 18, 0.35)"
                strokeWidth="1.5"
              />

              {/* Bars for Each Year */}
              {chartPoints.map((pt, idx) => {
                const cx = padLeft + colStep * idx + colStep / 2;
                const x = cx - barW / 2;
                const isHovered = hoveredYear === pt.year;
                const gradId = BAR_GRADIENT_IDS[idx % BAR_GRADIENT_IDS.length];

                if (pt.gpsScore === null) {
                  const placeholderH = plotH * 0.48;
                  const placeholderY = plotBottom - placeholderH;
                  return (
                    <g
                      key={pt.year}
                      onMouseEnter={() => setHoveredYear(pt.year)}
                      onMouseLeave={() => setHoveredYear(null)}
                      onClick={() => {
                        if (canEdit) openManualForm(pt.year);
                      }}
                      className={canEdit ? 'cursor-pointer' : ''}
                    >
                      <rect
                        x={x}
                        y={placeholderY}
                        width={barW}
                        height={placeholderH}
                        rx={10}
                        fill={
                          isHovered
                            ? 'rgba(255, 255, 255, 0.9)'
                            : 'rgba(255, 255, 255, 0.65)'
                        }
                        stroke="#EA580C"
                        strokeWidth="2"
                        strokeDasharray="6 5"
                      />
                      <text
                        x={cx}
                        y={placeholderY + placeholderH / 2 - 6}
                        textAnchor="middle"
                        className="fill-orange-800 text-[11px] font-bold"
                      >
                        {canEdit ? '+ Isi Manual' : 'Manual'}
                      </text>
                      <text
                        x={cx}
                        y={placeholderY + placeholderH / 2 + 12}
                        textAnchor="middle"
                        className="fill-orange-700 text-[10px] font-medium"
                      >
                        Belum Diisi
                      </text>
                      <text
                        x={cx}
                        y={plotBottom + 22}
                        textAnchor="middle"
                        className="fill-slate-900 text-[13px] font-bold font-mono"
                      >
                        {pt.year}
                      </text>
                      <text
                        x={cx}
                        y={plotBottom + 37}
                        textAnchor="middle"
                        className="fill-orange-700 text-[10px] font-semibold"
                      >
                        Pengisian Manual
                      </text>
                    </g>
                  );
                }

                const topY = yForScore(pt.gpsScore);
                const barH = Math.max(20, plotBottom - topY);

                return (
                  <g
                    key={pt.year}
                    onMouseEnter={() => setHoveredYear(pt.year)}
                    onMouseLeave={() => setHoveredYear(null)}
                    onClick={() => {
                      if (canEdit) openManualForm(pt.year);
                    }}
                    className={canEdit ? 'cursor-pointer' : 'cursor-default'}
                  >
                    {/* Vibrant Bar */}
                    <rect
                      x={x}
                      y={topY}
                      width={barW}
                      height={barH}
                      rx={10}
                      fill={`url(#${gradId})`}
                      stroke={isHovered ? '#0F172A' : '#FFFFFF'}
                      strokeWidth={isHovered ? 2.5 : 1.5}
                    />

                    {/* Crisp Value Callout Badge Above Bar */}
                    <rect
                      x={cx - 28}
                      y={Math.max(4, topY - 30)}
                      width={56}
                      height={22}
                      rx={6}
                      fill="#FFFFFF"
                      stroke="#FB923C"
                      strokeWidth="1.5"
                    />
                    <text
                      x={cx}
                      y={Math.max(19, topY - 15)}
                      textAnchor="middle"
                      className="fill-[#0B3B8C] text-[12px] font-extrabold font-mono"
                    >
                      {pt.gpsScore.toFixed(2)}
                    </text>

                    {/* X-Axis Year & Source Sub-Label */}
                    <text
                      x={cx}
                      y={plotBottom + 22}
                      textAnchor="middle"
                      className="fill-slate-900 text-[13px] font-bold font-mono"
                    >
                      {pt.year}
                    </text>
                    <text
                      x={cx}
                      y={plotBottom + 37}
                      textAnchor="middle"
                      className={`text-[10px] font-semibold ${
                        pt.deltaFromPrev !== null && pt.deltaFromPrev <= 0
                          ? 'fill-emerald-700'
                          : pt.isManual
                            ? 'fill-[#0B3B8C]'
                            : 'fill-slate-600'
                      }`}
                    >
                      {pt.deltaFromPrev !== null
                        ? `${pt.deltaFromPrev <= 0 ? '▲ Naik ' : '▼ +'}${Math.abs(pt.deltaFromPrev).toFixed(2)}`
                        : pt.isManual
                          ? 'Manual'
                          : 'Tahun Asas'}
                    </text>
                  </g>
                );
              })}

              {/* Smooth Orange-Gold Trend Curve Connecting Filled Years */}
              {trendLinePoints.length >= 2 && (
                <path
                  d={smoothLinePath}
                  fill="none"
                  stroke="#EA580C"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              )}

              {/* Nodes on Trend Curve */}
              {trendLinePoints.map((node) => (
                <g key={`node_${node.year}`} className="pointer-events-none">
                  <circle
                    cx={node.cx}
                    cy={node.cy}
                    r={6.5}
                    fill="#F59E0B"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                </g>
              ))}
            </svg>
          </div>

          {/* Year-by-Year Score Cards Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-3 border-t border-orange-200/80">
            {chartPoints.map((pt, idx) => {
              const badgeCls =
                pt.gpsScore === null
                  ? 'bg-amber-50/95 border-amber-300 border-dashed text-amber-900'
                  : BAR_ACCENT_BADGES[idx % BAR_ACCENT_BADGES.length];

              return (
                <div
                  key={pt.year}
                  onMouseEnter={() => setHoveredYear(pt.year)}
                  onMouseLeave={() => setHoveredYear(null)}
                  className={`rounded-xl border p-3 shadow-sm transition-shadow hover:shadow-md flex flex-col justify-between gap-2 ${badgeCls}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold font-mono tabular-nums">
                        TAHUN {pt.year}
                      </span>
                      <p className="text-lg font-extrabold font-mono tabular-nums mt-0.5">
                        {pt.gpsScore !== null ? pt.gpsScore.toFixed(2) : 'Belum Diisi'}
                      </p>
                    </div>

                    {pt.deltaFromPrev !== null && (
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-bold font-mono tabular-nums rounded ${
                          pt.deltaFromPrev <= 0
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-600 text-white'
                        }`}
                      >
                        {pt.deltaFromPrev <= 0
                          ? pt.deltaFromPrev.toFixed(2)
                          : `+${pt.deltaFromPrev.toFixed(2)}`}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] opacity-85 line-clamp-2 leading-snug">
                    {pt.catatan || (pt.gpsScore !== null ? 'Rekod GPS PAJSK' : 'Pengisian manual')}
                  </p>

                  {canEdit && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-black/10">
                      <button
                        type="button"
                        onClick={() => openManualForm(pt.year)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-white/90 hover:bg-white text-slate-800 rounded border border-slate-200 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3 text-[#0B3B8C]" />
                        <span>{pt.gpsScore !== null ? 'Sunting' : 'Isi GPS'}</span>
                      </button>

                      {pt.persistedId && (
                        <>
                          {confirmDeleteId === pt.persistedId ? (
                            <button
                              type="button"
                              disabled={deletingId === pt.persistedId}
                              onClick={() => void handleConfirmDelete(pt.persistedId!)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold bg-red-600 hover:bg-red-700 text-white rounded cursor-pointer disabled:opacity-60"
                            >
                              <span>{deletingId === pt.persistedId ? '...' : 'Sahkan'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(pt.persistedId)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-white/90 hover:bg-red-50 text-red-600 rounded border border-red-200 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>{pt.year <= 2026 ? 'Reset' : 'Padam'}</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
