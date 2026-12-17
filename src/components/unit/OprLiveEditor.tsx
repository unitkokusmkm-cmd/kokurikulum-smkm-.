import { useEffect, useState } from 'react';
import {
  Plus,
  Printer,
  Save,
  Trash2,
  ClipboardList,
  Image as ImageIcon,
  Eye,
  Download,
} from 'lucide-react';
import {
  SCHOOL_ADDRESS,
  SCHOOL_FULL_NAME,
  getCategoryLabel,
} from '../../constants/kokurikulumData';
import { SchoolCrest } from '../SchoolCrest';
import { PdfPreviewModal, type PdfPreviewSource } from '../PdfPreviewModal';
import {
  buildOprPdf,
  pdfDocToBytes,
  safeFileSlug,
} from '../../utils/pdfGenerator';
import type { KokurikulumUnit, SchoolYear, UnitOpr } from '../../types';

interface OprLiveEditorProps {
  unit: KokurikulumUnit;
  year: SchoolYear;
  oprs: UnitOpr[];
  canEdit: boolean;
  onSaveOpr: (
    opr: Omit<UnitOpr, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<string>;
  onDeleteOpr: (id: string) => Promise<void>;
}

function createEmptyOpr(unit: KokurikulumUnit, year: SchoolYear, index: number): UnitOpr {
  return {
    id: '',
    schoolId: 'smk-mergong',
    unitId: unit.id,
    year,
    bilangan: `Perjumpaan ${index}`,
    tajuk: `Aktiviti Mingguan ${unit.name} Bil. ${index}`,
    tarikh: `${year}-03-04`,
    masa: '2:00 Petang – 3:30 Petang',
    tempat: 'Kawasan Sekolah SMK Mergong',
    kehadiranLelaki: 18,
    kehadiranPerempuan: 20,
    jumlahAhli: 42,
    objektif:
      '1. Melatih kemahiran asas dan semangat berpasukan dalam kalangan ahli.\n2. Memastikan kehadiran dan penglibatan aktif murid direkodkan untuk PAJSK.',
    aktiviti:
      '1. Taklimat ringkas dan semakan kehadiran oleh guru penasihat.\n2. Pelaksanaan aktiviti teras mingguan mengikut modul unit.\n3. Rumusan dan refleksi penutup.',
    kekuatan: 'Murid memberikan kerjasama yang baik dan menepati masa perjumpaan.',
    penambahbaikan: 'Memperbanyakkan aktiviti amali berkumpulan pada perjumpaan akan datang.',
    guruPelapor: 'Guru Penasihat Bertugas',
    imageUrl: '',
    authorUid: '',
  };
}

export function OprLiveEditor({
  unit,
  year,
  oprs,
  canEdit,
  onSaveOpr,
  onDeleteOpr,
}: OprLiveEditorProps) {
  const unitOprs = oprs.filter((o) => o.unitId === unit.id && o.year === year);
  const [selectedId, setSelectedId] = useState<string>(unitOprs[0]?.id ?? 'new');
  const [userChoseNew, setUserChoseNew] = useState(false);
  const [draft, setDraft] = useState<UnitOpr>(
    unitOprs[0] ?? createEmptyOpr(unit, year, 1)
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<PdfPreviewSource | null>(null);

  useEffect(() => {
    if (unitOprs.length === 0) return;
    const stillExists = unitOprs.some((o) => o.id === selectedId);
    if ((!canEdit || !userChoseNew) && !stillExists) {
      setSelectedId(unitOprs[0].id);
      setDraft(unitOprs[0]);
    }
  }, [unitOprs, canEdit, selectedId, userChoseNew]);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setImgError(false);
    if (id === 'new') {
      setUserChoseNew(true);
      setDraft(createEmptyOpr(unit, year, unitOprs.length + 1));
    } else {
      setUserChoseNew(false);
      const found = unitOprs.find((o) => o.id === id);
      if (found) setDraft(found);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    try {
      const isNew = !draft.id;
      const savedId = await onSaveOpr(
        {
          id: draft.id,
          unitId: unit.id,
          year,
          bilangan: draft.bilangan,
          tajuk: draft.tajuk,
          tarikh: draft.tarikh,
          masa: draft.masa,
          tempat: draft.tempat,
          kehadiranLelaki: Number(draft.kehadiranLelaki) || 0,
          kehadiranPerempuan: Number(draft.kehadiranPerempuan) || 0,
          jumlahAhli: Number(draft.jumlahAhli) || 0,
          objektif: draft.objektif,
          aktiviti: draft.aktiviti,
          kekuatan: draft.kekuatan,
          penambahbaikan: draft.penambahbaikan,
          guruPelapor: draft.guruPelapor,
          imageUrl: draft.imageUrl.trim(),
        },
        isNew
      );
      setDraft((prev) => ({ ...prev, id: savedId }));
      setSelectedId(savedId);
      setUserChoseNew(false);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!canEdit || !draft.id) return;
    await onDeleteOpr(draft.id);
    const remaining = unitOprs.filter((o) => o.id !== draft.id);
    if (remaining[0]) {
      setSelectedId(remaining[0].id);
      setDraft(remaining[0]);
    } else {
      setSelectedId('new');
      setDraft(createEmptyOpr(unit, year, 1));
    }
  };

  const handleOpenPdf = async () => {
    setPdfBusy(true);
    try {
      const doc = await buildOprPdf(unit, year, draft);
      setPdfPreview({
        title: `OPR ${unit.name} - ${draft.bilangan || 'Laporan'}`,
        subtitle: `Tahun ${year}`,
        fileName: `opr_${safeFileSlug(unit.name)}_${safeFileSlug(draft.bilangan || String(year))}_${year}.pdf`,
        source: pdfDocToBytes(doc),
      });
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    setPdfBusy(true);
    try {
      const doc = await buildOprPdf(unit, year, draft);
      doc.save(
        `opr_${safeFileSlug(unit.name)}_${safeFileSlug(draft.bilangan || String(year))}_${year}.pdf`
      );
    } finally {
      setPdfBusy(false);
    }
  };

  const totalHadir =
    (Number(draft.kehadiranLelaki) || 0) + (Number(draft.kehadiranPerempuan) || 0);
  const peratus =
    draft.jumlahAhli > 0
      ? Math.min(100, Math.round((totalHadir / draft.jumlahAhli) * 100))
      : 0;

  if (!canEdit && unitOprs.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <ClipboardList className="w-8 h-8 text-slate-300 mx-auto" />
        <h3 className="text-sm font-semibold text-slate-900">
          Tiada Rekod Perjumpaan Mingguan (OPR)
        </h3>
        <p className="text-xs text-slate-500">
          Belum ada laporan OPR diterbitkan bagi {unit.name} untuk Tahun {year}.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <ClipboardList className="w-4 h-4 text-teal-700" />
          <span className="text-sm font-semibold text-slate-900">
            {canEdit
              ? 'Rekod Perjumpaan Mingguan / OPR (Pratonton Masa Nyata)'
              : 'Rekod Perjumpaan Mingguan (OPR)'}
          </span>
          <span className="text-xs text-slate-400">·</span>
          <select
            value={selectedId}
            onChange={(e) => handleSelect(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg"
          >
            {unitOprs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.bilangan} — {o.tajuk}
              </option>
            ))}
            {canEdit && <option value="new">+ OPR Perjumpaan Baharu</option>}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {canEdit && savedNotice && (
            <span className="text-xs font-medium text-emerald-700">
              OPR berjaya disimpan
            </span>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => handleSelect('new')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>OPR Baharu</span>
            </button>
          )}
          {canEdit && draft.id && (
            <button
              type="button"
              onClick={() => void handleDelete()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-xs font-medium text-red-600 rounded-lg hover:bg-red-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Padam</span>
            </button>
          )}
          <button
            type="button"
            disabled={pdfBusy}
            onClick={() => void handleOpenPdf()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#0B3B8C]" />
            <span>Paparan PDF</span>
          </button>
          <button
            type="button"
            disabled={pdfBusy}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B3B8C] text-white text-xs font-medium rounded-lg hover:bg-[#082B66] disabled:opacity-60 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{pdfBusy ? 'Menjana...' : 'Muat Turun PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {/* Split Screen (Owner) or Full-Width Preview (Viewer) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {canEdit && (
        <form
          onSubmit={handleSave}
          className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Borang One Page Report (OPR)
            </h3>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan OPR'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Perjumpaan Ke-
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={draft.bilangan}
                onChange={(e) => setDraft({ ...draft, bilangan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tarikh
              </label>
              <input
                type="date"
                value={draft.tarikh}
                onChange={(e) => setDraft({ ...draft, tarikh: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tajuk Program / Aktiviti
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={draft.tajuk}
              onChange={(e) => setDraft({ ...draft, tajuk: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Masa
              </label>
              <input
                type="text"
                maxLength={60}
                value={draft.masa}
                onChange={(e) => setDraft({ ...draft, masa: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tempat
              </label>
              <input
                type="text"
                maxLength={160}
                value={draft.tempat}
                onChange={(e) => setDraft({ ...draft, tempat: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Hadir (L)
              </label>
              <input
                type="number"
                min={0}
                max={2000}
                value={draft.kehadiranLelaki}
                onChange={(e) =>
                  setDraft({ ...draft, kehadiranLelaki: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Hadir (P)
              </label>
              <input
                type="number"
                min={0}
                max={2000}
                value={draft.kehadiranPerempuan}
                onChange={(e) =>
                  setDraft({ ...draft, kehadiranPerempuan: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jumlah Ahli
              </label>
              <input
                type="number"
                min={0}
                max={4000}
                value={draft.jumlahAhli}
                onChange={(e) =>
                  setDraft({ ...draft, jumlahAhli: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Objektif Aktiviti
            </label>
            <textarea
              rows={2}
              maxLength={2500}
              value={draft.objektif}
              onChange={(e) => setDraft({ ...draft, objektif: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Ringkasan Pelaksanaan Aktiviti
            </label>
            <textarea
              rows={3}
              maxLength={3500}
              value={draft.aktiviti}
              onChange={(e) => setDraft({ ...draft, aktiviti: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kekuatan / Impak
              </label>
              <textarea
                rows={2}
                maxLength={2000}
                value={draft.kekuatan}
                onChange={(e) => setDraft({ ...draft, kekuatan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Cadangan Penambahbaikan
              </label>
              <textarea
                rows={2}
                maxLength={2000}
                value={draft.penambahbaikan}
                onChange={(e) =>
                  setDraft({ ...draft, penambahbaikan: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Disediakan Oleh (Guru Pelapor)
              </label>
              <input
                type="text"
                maxLength={120}
                value={draft.guruPelapor}
                onChange={(e) => setDraft({ ...draft, guruPelapor: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pautan Gambar Aktiviti (URL)
              </label>
              <input
                type="url"
                maxLength={500}
                value={draft.imageUrl}
                onChange={(e) => {
                  setImgError(false);
                  setDraft({ ...draft, imageUrl: e.target.value });
                }}
                placeholder="https://... (pilihan)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </form>
        )}

        {/* Real-Time OPR A4 Preview */}
        <div className={canEdit ? 'xl:col-span-7 print-area' : 'xl:col-span-12 print-area'}>
          <div className="bg-white border border-slate-300 rounded-xl p-8 text-slate-900 space-y-5">
            {/* Header */}
            <div className="flex items-center gap-4 border-b-2 border-[#082B66] pb-4">
              <SchoolCrest className="w-14 h-14 shrink-0" />
              <div className="flex-1">
                <h4 className="text-base font-bold uppercase tracking-tight text-[#082B66]">
                  ONE PAGE REPORT (OPR) · UNIT KOKURIKULUM
                </h4>
                <p className="text-xs font-semibold text-slate-700">
                  {SCHOOL_FULL_NAME} · {SCHOOL_ADDRESS}
                </p>
                <p className="text-xs font-semibold text-[#C8102E] mt-0.5">
                  {getCategoryLabel(unit.category)} · {unit.name} · Tahun {year}
                </p>
              </div>
              <div className="text-right font-mono text-xs font-semibold text-[#082B66] border border-[#082B66]/30 bg-blue-50/40 px-2.5 py-1.5 rounded">
                {draft.bilangan || 'OPR'}
              </div>
            </div>

            {/* Info Table */}
            <table className="w-full text-xs border border-slate-300">
              <tbody>
                <tr className="border-b border-slate-200">
                  <td className="py-2 px-3 font-semibold bg-slate-50 w-36">
                    Nama Program
                  </td>
                  <td className="py-2 px-3 font-semibold text-slate-900" colSpan={3}>
                    {draft.tajuk || '-'}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="py-2 px-3 font-semibold bg-slate-50">Tarikh</td>
                  <td className="py-2 px-3 font-mono tabular-nums">
                    {draft.tarikh || '-'}
                  </td>
                  <td className="py-2 px-3 font-semibold bg-slate-50 w-24">Masa</td>
                  <td className="py-2 px-3">{draft.masa || '-'}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="py-2 px-3 font-semibold bg-slate-50">Tempat</td>
                  <td className="py-2 px-3">{draft.tempat || '-'}</td>
                  <td className="py-2 px-3 font-semibold bg-slate-50">Kehadiran</td>
                  <td className="py-2 px-3 font-mono tabular-nums">
                    L: {draft.kehadiranLelaki} · P: {draft.kehadiranPerempuan} · Jumlah:{' '}
                    {totalHadir}/{draft.jumlahAhli} ({peratus}%)
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Body Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
              <div className="border border-slate-200 rounded-lg p-3.5">
                <h5 className="font-bold text-slate-900 uppercase mb-1.5">Objektif</h5>
                <p className="text-slate-700 whitespace-pre-line">
                  {draft.objektif || '-'}
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3.5">
                <h5 className="font-bold text-slate-900 uppercase mb-1.5">
                  Pelaksanaan Aktiviti
                </h5>
                <p className="text-slate-700 whitespace-pre-line">
                  {draft.aktiviti || '-'}
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3.5">
                <h5 className="font-bold text-slate-900 uppercase mb-1.5">
                  Kekuatan / Impak
                </h5>
                <p className="text-slate-700 whitespace-pre-line">
                  {draft.kekuatan || '-'}
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3.5">
                <h5 className="font-bold text-slate-900 uppercase mb-1.5">
                  Penambahbaikan
                </h5>
                <p className="text-slate-700 whitespace-pre-line">
                  {draft.penambahbaikan || '-'}
                </p>
              </div>
            </div>

            {/* Activity Photo Frame */}
            <div className="border border-slate-200 rounded-lg p-3.5">
              <p className="text-xs font-bold text-slate-900 uppercase mb-2">
                Lampiran Bergambar Aktiviti
              </p>
              {draft.imageUrl && !imgError && /^https?:\/\//i.test(draft.imageUrl) ? (
                <img
                  src={draft.imageUrl}
                  alt={draft.tajuk}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full max-h-56 object-cover rounded border border-slate-200"
                />
              ) : (
                <div className="h-32 bg-slate-50 border border-dashed border-slate-300 rounded flex flex-col items-center justify-center text-slate-400 text-xs">
                  <ImageIcon className="w-6 h-6 mb-1" />
                  <span>
                    Ruang foto aktiviti (masukkan URL gambar atau cetak ruang lampiran)
                  </span>
                </div>
              )}
            </div>

            {/* Reporter Sign-off */}
            <div className="flex items-end justify-between pt-4 border-t border-slate-200 text-xs">
              <div>
                <p className="text-slate-500">Disediakan oleh:</p>
                <p className="font-semibold text-slate-900 mt-1">
                  {draft.guruPelapor || 'Guru Penasihat'}
                </p>
                <p className="text-slate-500">Guru Penasihat {unit.name}</p>
              </div>
              <div className="text-right font-mono text-slate-500 tabular-nums">
                {SCHOOL_FULL_NAME} · {year}
              </div>
            </div>
          </div>
        </div>
      </div>

      <PdfPreviewModal preview={pdfPreview} onClose={() => setPdfPreview(null)} />
    </div>
  );
}
