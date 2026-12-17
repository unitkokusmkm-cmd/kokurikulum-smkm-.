import { useEffect, useState } from 'react';
import { Plus, Printer, Save, Trash2, FileText, Eye, Download } from 'lucide-react';
import {
  SCHOOL_ADDRESS,
  SCHOOL_FULL_NAME,
  getCategoryLabel,
} from '../../constants/kokurikulumData';
import { SchoolCrest } from '../SchoolCrest';
import { PdfPreviewModal, type PdfPreviewSource } from '../PdfPreviewModal';
import {
  buildMinitMesyuaratPdf,
  pdfDocToBytes,
  safeFileSlug,
} from '../../utils/pdfGenerator';
import type { KokurikulumUnit, SchoolYear, UnitMeeting } from '../../types';

interface MinitMesyuaratLiveEditorProps {
  unit: KokurikulumUnit;
  year: SchoolYear;
  meetings: UnitMeeting[];
  canEdit: boolean;
  onSaveMeeting: (
    meeting: Omit<UnitMeeting, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<string>;
  onDeleteMeeting: (id: string) => Promise<void>;
}

function createEmptyDraft(unit: KokurikulumUnit, year: SchoolYear, index: number): UnitMeeting {
  return {
    id: '',
    schoolId: 'smk-mergong',
    unitId: unit.id,
    year,
    bilangan: `Mesyuarat Bil. ${index}/${year}`,
    tajuk: `Mesyuarat Agung / Perjumpaan ${unit.name}`,
    tarikh: `${year}-02-18`,
    masa: '2:00 Petang – 3:30 Petang',
    tempat: 'Dewan / Bilik Darjah SMK Mergong',
    kehadiranGuru: '1. Guru Penasihat 1\n2. Guru Penasihat 2',
    kehadiranMurid: '35 / 40 orang ahli hadir',
    perutusan:
      `Pengerusi mengalu-alukan kehadiran semua guru penasihat dan ahli unit bagi tahun persekolahan ${year} serta menerangkan halatuju aktiviti tahunan.`,
    perkaraBerbangkit: 'Tiada perkara berbangkit.',
    laporanAktiviti:
      'Pembentangan pelan perancangan tahunan, pelantikan Ahli Jawatankuasa baharu, serta penetapan jadual perjumpaan mingguan.',
    halLain:
      'Peringatan pemakaian pakaian seragam / sukan yang lengkap dan pematuhan aspek keselamatan semasa aktiviti.',
    penangguhan: 'Mesyuarat ditangguhkan pada jam 3:30 petang dengan ucapan terima kasih.',
    disediakanOleh: 'Setiausaha Unit',
    disemakOleh: 'Ketua Guru Penasihat',
    authorUid: '',
  };
}

export function MinitMesyuaratLiveEditor({
  unit,
  year,
  meetings,
  canEdit,
  onSaveMeeting,
  onDeleteMeeting,
}: MinitMesyuaratLiveEditorProps) {
  const unitMeetings = meetings.filter(
    (m) => m.unitId === unit.id && m.year === year
  );

  const [selectedId, setSelectedId] = useState<string>(unitMeetings[0]?.id ?? 'new');
  const [userChoseNew, setUserChoseNew] = useState(false);
  const [draft, setDraft] = useState<UnitMeeting>(
    unitMeetings[0] ?? createEmptyDraft(unit, year, 1)
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<PdfPreviewSource | null>(null);

  useEffect(() => {
    if (unitMeetings.length === 0) return;
    const stillExists = unitMeetings.some((m) => m.id === selectedId);
    if ((!canEdit || !userChoseNew) && !stillExists) {
      setSelectedId(unitMeetings[0].id);
      setDraft(unitMeetings[0]);
    }
  }, [unitMeetings, canEdit, selectedId, userChoseNew]);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    if (id === 'new') {
      setUserChoseNew(true);
      setDraft(createEmptyDraft(unit, year, unitMeetings.length + 1));
    } else {
      setUserChoseNew(false);
      const found = unitMeetings.find((m) => m.id === id);
      if (found) setDraft(found);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    try {
      const isNew = !draft.id;
      const savedId = await onSaveMeeting(
        {
          id: draft.id,
          unitId: unit.id,
          year,
          bilangan: draft.bilangan,
          tajuk: draft.tajuk,
          tarikh: draft.tarikh,
          masa: draft.masa,
          tempat: draft.tempat,
          kehadiranGuru: draft.kehadiranGuru,
          kehadiranMurid: draft.kehadiranMurid,
          perutusan: draft.perutusan,
          perkaraBerbangkit: draft.perkaraBerbangkit,
          laporanAktiviti: draft.laporanAktiviti,
          halLain: draft.halLain,
          penangguhan: draft.penangguhan,
          disediakanOleh: draft.disediakanOleh,
          disemakOleh: draft.disemakOleh,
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
    await onDeleteMeeting(draft.id);
    const remaining = unitMeetings.filter((m) => m.id !== draft.id);
    if (remaining[0]) {
      setSelectedId(remaining[0].id);
      setDraft(remaining[0]);
    } else {
      setSelectedId('new');
      setDraft(createEmptyDraft(unit, year, 1));
    }
  };

  const handleOpenPdf = async () => {
    setPdfBusy(true);
    try {
      const doc = await buildMinitMesyuaratPdf(unit, year, draft);
      setPdfPreview({
        title: `Minit Mesyuarat ${unit.name}`,
        subtitle: `${draft.bilangan || 'Mesyuarat'} · Tahun ${year}`,
        fileName: `minit_${safeFileSlug(unit.name)}_${safeFileSlug(draft.bilangan || String(year))}_${year}.pdf`,
        source: pdfDocToBytes(doc),
      });
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    setPdfBusy(true);
    try {
      const doc = await buildMinitMesyuaratPdf(unit, year, draft);
      doc.save(
        `minit_${safeFileSlug(unit.name)}_${safeFileSlug(draft.bilangan || String(year))}_${year}.pdf`
      );
    } finally {
      setPdfBusy(false);
    }
  };

  if (!canEdit && unitMeetings.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <FileText className="w-8 h-8 text-slate-300 mx-auto" />
        <h3 className="text-sm font-semibold text-slate-900">
          Tiada Rekod Minit Mesyuarat
        </h3>
        <p className="text-xs text-slate-500">
          Belum ada minit mesyuarat diterbitkan bagi {unit.name} untuk Tahun {year}.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <FileText className="w-4 h-4 text-teal-700" />
          <span className="text-sm font-semibold text-slate-900">
            {canEdit
              ? 'Minit Mesyuarat (Pratonton Masa Nyata)'
              : 'Minit Mesyuarat Unit'}
          </span>
          <span className="text-xs text-slate-400">·</span>
          <select
            value={selectedId}
            onChange={(e) => handleSelect(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg"
          >
            {unitMeetings.map((m) => (
              <option key={m.id} value={m.id}>
                {m.bilangan} — {m.tajuk}
              </option>
            ))}
            {canEdit && <option value="new">+ Minit Mesyuarat Baharu</option>}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {canEdit && savedNotice && (
            <span className="text-xs font-medium text-emerald-700">
              Disimpan ke pangkalan data
            </span>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => handleSelect('new')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Minit Baharu</span>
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

      {/* Split Screen (Owner) or Full-Width Document (Viewer) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {canEdit && (
        <form
          onSubmit={handleSave}
          className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Borang Pengisian Minit Mesyuarat
            </h3>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Minit'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Bilangan Mesyuarat
              </label>
              <input
                type="text"
                required
                maxLength={80}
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
              Tajuk Mesyuarat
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

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kehadiran Guru Penasihat
            </label>
            <textarea
              rows={2}
              maxLength={1500}
              value={draft.kehadiranGuru}
              onChange={(e) => setDraft({ ...draft, kehadiranGuru: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kehadiran Murid
            </label>
            <input
              type="text"
              maxLength={200}
              value={draft.kehadiranMurid}
              onChange={(e) => setDraft({ ...draft, kehadiranMurid: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              1. Perutusan Pengerusi
            </label>
            <textarea
              rows={3}
              maxLength={4000}
              value={draft.perutusan}
              onChange={(e) => setDraft({ ...draft, perutusan: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              2. Perkara Berbangkit
            </label>
            <textarea
              rows={2}
              maxLength={4000}
              value={draft.perkaraBerbangkit}
              onChange={(e) => setDraft({ ...draft, perkaraBerbangkit: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              3. Perbincangan / Laporan Aktiviti
            </label>
            <textarea
              rows={3}
              maxLength={4000}
              value={draft.laporanAktiviti}
              onChange={(e) => setDraft({ ...draft, laporanAktiviti: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              4. Hal-Hal Lain
            </label>
            <textarea
              rows={2}
              maxLength={4000}
              value={draft.halLain}
              onChange={(e) => setDraft({ ...draft, halLain: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              5. Ucapan Penangguhan
            </label>
            <textarea
              rows={2}
              maxLength={1000}
              value={draft.penangguhan}
              onChange={(e) => setDraft({ ...draft, penangguhan: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Disediakan Oleh
              </label>
              <input
                type="text"
                maxLength={120}
                value={draft.disediakanOleh}
                onChange={(e) => setDraft({ ...draft, disediakanOleh: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Disahkan / Disemak Oleh
              </label>
              <input
                type="text"
                maxLength={120}
                value={draft.disemakOleh}
                onChange={(e) => setDraft({ ...draft, disemakOleh: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </form>
        )}

        {/* Live Real-Time Official Document Preview */}
        <div className={canEdit ? 'xl:col-span-7 print-area' : 'xl:col-span-12 print-area'}>
          <div className="bg-white border border-slate-300 rounded-xl p-8 md:p-10 text-slate-900 space-y-6">
            {/* School Letterhead */}
            <div className="flex items-center gap-4 border-b-2 border-[#082B66] pb-4">
              <SchoolCrest className="w-14 h-14 shrink-0" />
              <div className="flex-1">
                <h4 className="text-base font-bold uppercase tracking-tight text-[#082B66]">
                  {SCHOOL_FULL_NAME}
                </h4>
                <p className="text-xs text-slate-600">{SCHOOL_ADDRESS}</p>
                <p className="text-xs font-semibold text-[#C8102E] mt-0.5">
                  Unit Kokurikulum · {getCategoryLabel(unit.category)} · {unit.name} (Tahun {year})
                </p>
              </div>
              <div className="text-right text-xs font-mono text-slate-600 tabular-nums">
                {draft.bilangan || '-'}
              </div>
            </div>

            <div className="text-center">
              <h3 className="text-base font-bold uppercase underline underline-offset-4">
                MINIT MESYUARAT {unit.name}
              </h3>
              <p className="text-sm font-medium text-slate-700 mt-1">
                {draft.tajuk || 'Tajuk Mesyuarat'}
              </p>
            </div>

            {/* Metadata Grid */}
            <table className="w-full text-xs border border-slate-300">
              <tbody>
                <tr className="border-b border-slate-200">
                  <td className="py-2 px-3 font-semibold bg-slate-50 w-36">Tarikh</td>
                  <td className="py-2 px-3 font-mono tabular-nums">{draft.tarikh || '-'}</td>
                  <td className="py-2 px-3 font-semibold bg-slate-50 w-28">Masa</td>
                  <td className="py-2 px-3">{draft.masa || '-'}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="py-2 px-3 font-semibold bg-slate-50">Tempat</td>
                  <td className="py-2 px-3" colSpan={3}>{draft.tempat || '-'}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="py-2 px-3 font-semibold bg-slate-50 align-top">Kehadiran Guru</td>
                  <td className="py-2 px-3 whitespace-pre-line" colSpan={3}>
                    {draft.kehadiranGuru || '-'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-semibold bg-slate-50">Kehadiran Murid</td>
                  <td className="py-2 px-3" colSpan={3}>{draft.kehadiranMurid || '-'}</td>
                </tr>
              </tbody>
            </table>

            {/* Body Sections */}
            <div className="space-y-4 text-sm leading-relaxed">
              <div>
                <h5 className="font-bold text-slate-900 mb-1">1.0 Perutusan Pengerusi</h5>
                <p className="text-slate-700 whitespace-pre-line pl-4">
                  {draft.perutusan || '-'}
                </p>
              </div>
              <div>
                <h5 className="font-bold text-slate-900 mb-1">2.0 Perkara Berbangkit</h5>
                <p className="text-slate-700 whitespace-pre-line pl-4">
                  {draft.perkaraBerbangkit || '-'}
                </p>
              </div>
              <div>
                <h5 className="font-bold text-slate-900 mb-1">
                  3.0 Perbincangan & Laporan Aktiviti
                </h5>
                <p className="text-slate-700 whitespace-pre-line pl-4">
                  {draft.laporanAktiviti || '-'}
                </p>
              </div>
              <div>
                <h5 className="font-bold text-slate-900 mb-1">4.0 Hal-Hal Lain</h5>
                <p className="text-slate-700 whitespace-pre-line pl-4">
                  {draft.halLain || '-'}
                </p>
              </div>
              <div>
                <h5 className="font-bold text-slate-900 mb-1">5.0 Ucapan Penangguhan</h5>
                <p className="text-slate-700 whitespace-pre-line pl-4">
                  {draft.penangguhan || '-'}
                </p>
              </div>
            </div>

            {/* Sign-off Block */}
            <div className="grid grid-cols-2 gap-8 pt-8 border-t border-slate-200 text-xs">
              <div>
                <p className="text-slate-500 mb-10">Disediakan oleh,</p>
                <div className="border-t border-slate-400 pt-1.5 font-semibold text-slate-900">
                  {draft.disediakanOleh || 'Setiausaha Unit'}
                </div>
                <p className="text-slate-500">Setiausaha {unit.name}</p>
              </div>
              <div>
                <p className="text-slate-500 mb-10">Disemak dan disahkan oleh,</p>
                <div className="border-t border-slate-400 pt-1.5 font-semibold text-slate-900">
                  {draft.disemakOleh || 'Ketua Guru Penasihat'}
                </div>
                <p className="text-slate-500">Ketua Guru Penasihat {unit.name}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <PdfPreviewModal preview={pdfPreview} onClose={() => setPdfPreview(null)} />
    </div>
  );
}
