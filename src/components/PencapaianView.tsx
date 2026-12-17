import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Download, Search, Trophy, Eye } from 'lucide-react';
import { getCategoryLabel, UNIT_FOLDERS } from '../constants/kokurikulumData';
import type {
  Achievement,
  AchievementLevel,
  AchievementResult,
  KokurikulumUnit,
  SchoolYear,
} from '../types';
import { PdfPreviewModal, type PdfPreviewSource } from './PdfPreviewModal';
import {
  buildPencapaianPdf,
  pdfDocToBytes,
  safeFileSlug,
} from '../utils/pdfGenerator';

interface PencapaianViewProps {
  year: SchoolYear;
  units: KokurikulumUnit[];
  achievements: Achievement[];
  lockedUnit?: KokurikulumUnit;
  canEdit: boolean;
  onSaveAchievement: (
    unit: KokurikulumUnit,
    achievement: Omit<Achievement, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteAchievement: (id: string) => Promise<void>;
}

const LEVELS: AchievementLevel[] = [
  'Sekolah',
  'Daerah',
  'Negeri',
  'Kebangsaan',
  'Antarabangsa',
];

const RESULTS: AchievementResult[] = [
  'Johan',
  'Naib Johan',
  'Ketiga',
  'Saguhati',
  'Penyertaan',
];

export function PencapaianView({
  year,
  units,
  achievements,
  lockedUnit,
  canEdit,
  onSaveAchievement,
  onDeleteAchievement,
}: PencapaianViewProps) {
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('semua');
  const [categoryFilter, setCategoryFilter] = useState<string>('semua');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<Achievement | null>(null);

  const [selectedUnitId, setSelectedUnitId] = useState(lockedUnit?.id ?? units[0]?.id ?? '');
  const [namaMurid, setNamaMurid] = useState('');
  const [kelas, setKelas] = useState('');
  const [namaProgram, setNamaProgram] = useState('');
  const [tarikh, setTarikh] = useState(`${year}-05-15`);
  const [peringkat, setPeringkat] = useState<AchievementLevel>('Daerah');
  const [pencapaian, setPencapaian] = useState<AchievementResult>('Johan');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<PdfPreviewSource | null>(null);

  const filtered = useMemo(() => {
    return achievements
      .filter((a) => a.year === year)
      .filter((a) => (!lockedUnit ? true : a.unitId === lockedUnit.id))
      .filter((a) => (levelFilter === 'semua' ? true : a.peringkat === levelFilter))
      .filter((a) => (categoryFilter === 'semua' ? true : a.category === categoryFilter))
      .filter((a) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          a.namaMurid.toLowerCase().includes(q) ||
          a.namaProgram.toLowerCase().includes(q) ||
          a.unitName.toLowerCase().includes(q) ||
          a.kelas.toLowerCase().includes(q)
        );
      });
  }, [achievements, year, lockedUnit, levelFilter, categoryFilter, search]);

  const stats = useMemo(() => {
    const johan = filtered.filter((a) => a.pencapaian === 'Johan').length;
    const podium = filtered.filter((a) =>
      ['Johan', 'Naib Johan', 'Ketiga'].includes(a.pencapaian)
    ).length;
    const tinggi = filtered.filter((a) =>
      ['Negeri', 'Kebangsaan', 'Antarabangsa'].includes(a.peringkat)
    ).length;
    return { total: filtered.length, johan, podium, tinggi };
  }, [filtered]);

  const openNew = () => {
    setEditing(null);
    setSelectedUnitId(lockedUnit?.id ?? units[0]?.id ?? '');
    setNamaMurid('');
    setKelas('');
    setNamaProgram('');
    setTarikh(`${year}-05-15`);
    setPeringkat('Daerah');
    setPencapaian('Johan');
    setCatatan('');
    setIsFormOpen(true);
  };

  const openEdit = (item: Achievement) => {
    setEditing(item);
    setSelectedUnitId(item.unitId);
    setNamaMurid(item.namaMurid);
    setKelas(item.kelas);
    setNamaProgram(item.namaProgram);
    setTarikh(item.tarikh);
    setPeringkat(item.peringkat);
    setPencapaian(item.pencapaian);
    setCatatan(item.catatan);
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUnit = lockedUnit ?? units.find((u) => u.id === selectedUnitId);
    if (!targetUnit || !namaMurid.trim() || !namaProgram.trim()) return;
    setSaving(true);
    try {
      await onSaveAchievement(
        targetUnit,
        {
          id: editing?.id ?? '',
          unitId: targetUnit.id,
          unitName: targetUnit.name,
          category: targetUnit.category,
          year,
          namaMurid: namaMurid.trim(),
          kelas: kelas.trim(),
          namaProgram: namaProgram.trim(),
          tarikh,
          peringkat,
          pencapaian,
          catatan: catatan.trim(),
        },
        !editing
      );
      setIsFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const headers = [
      'Tahun',
      'Unit',
      'Kategori',
      'Nama Murid',
      'Kelas',
      'Pertandingan / Program',
      'Tarikh',
      'Peringkat',
      'Pencapaian',
      'Catatan',
    ];
    const rows = filtered.map((a) => [
      String(a.year),
      a.unitName,
      getCategoryLabel(a.category),
      a.namaMurid,
      a.kelas,
      a.namaProgram,
      a.tarikh,
      a.peringkat,
      a.pencapaian,
      a.catatan,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pencapaian_kokurikulum_smk_mergong_${year}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenPdf = async () => {
    setPdfBusy(true);
    try {
      const doc = await buildPencapaianPdf(year, filtered, lockedUnit?.name);
      const slug = lockedUnit ? safeFileSlug(lockedUnit.name) : 'sekolah';
      setPdfPreview({
        title: lockedUnit
          ? `Pencapaian ${lockedUnit.name} (${year})`
          : `Penyertaan & Pencapaian Murid (${year})`,
        subtitle: `${filtered.length} rekod`,
        fileName: `pencapaian_${slug}_${year}.pdf`,
        source: pdfDocToBytes(doc),
      });
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    setPdfBusy(true);
    try {
      const doc = await buildPencapaianPdf(year, filtered, lockedUnit?.name);
      const slug = lockedUnit ? safeFileSlug(lockedUnit.name) : 'sekolah';
      doc.save(`pencapaian_${slug}_${year}.pdf`);
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {lockedUnit
              ? `Penyertaan & Pencapaian · ${lockedUnit.name} (${year})`
              : `Penyertaan & Pencapaian Murid (${year})`}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Rekod penglibatan kejohanan, pertandingan dan pencapaian pingat murid.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleOpenPdf()}
            disabled={pdfBusy}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-300 bg-white text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <Eye className="w-4 h-4 text-[#0B3B8C]" />
            <span>Paparan PDF</span>
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadPdf()}
            disabled={pdfBusy}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#0B3B8C] text-white text-sm font-medium rounded-lg hover:bg-[#082B66] disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{pdfBusy ? 'Menjana...' : 'Muat Turun PDF'}</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-300 bg-white text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Muat Turun CSV</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B3B8C] text-white text-sm font-medium rounded-lg hover:bg-[#082B66] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Rekod Pencapaian</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Jumlah Rekod</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {stats.total}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Johan</p>
          <p className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums mt-1">
            {stats.johan}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Kedudukan Podium (1–3)</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {stats.podium}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Negeri / Kebangsaan / Antarabangsa</p>
          <p className="text-2xl font-semibold text-teal-700 font-mono tabular-nums mt-1">
            {stats.tinggi}
          </p>
        </div>
      </div>

      {canEdit && isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">
              {editing ? 'Kemaskini Rekod Pencapaian' : `Tambah Penyertaan / Pencapaian (${year})`}
            </h3>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Tutup
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {!lockedUnit && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Unit Kokurikulum
                </label>
                <select
                  value={selectedUnitId}
                  disabled={!!editing}
                  onChange={(e) => setSelectedUnitId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({getCategoryLabel(u.category)})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Murid / Pasukan
              </label>
              <input
                type="text"
                required
                maxLength={200}
                value={namaMurid}
                onChange={(e) => setNamaMurid(e.target.value)}
                placeholder="Nama penuh murid atau pasukan"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kelas / Tingkatan
              </label>
              <input
                type="text"
                maxLength={60}
                value={kelas}
                onChange={(e) => setKelas(e.target.value)}
                placeholder="Cth: 4 Sains 1"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Program / Pertandingan
              </label>
              <input
                type="text"
                required
                maxLength={240}
                value={namaProgram}
                onChange={(e) => setNamaProgram(e.target.value)}
                placeholder="Cth: Kejohanan Olahraga MSSD Kota Setar"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tarikh
              </label>
              <input
                type="date"
                value={tarikh}
                onChange={(e) => setTarikh(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Peringkat
              </label>
              <select
                value={peringkat}
                onChange={(e) => setPeringkat(e.target.value as AchievementLevel)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pencapaian
              </label>
              <select
                value={pencapaian}
                onChange={(e) => setPencapaian(e.target.value as AchievementResult)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {RESULTS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Catatan
              </label>
              <input
                type="text"
                maxLength={1000}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Catatan tambahan / guru pengiring"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Rekod'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari murid, program, kelas atau unit..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
        {!lockedUnit && (
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
          >
            <option value="semua">Semua Folder Unit</option>
            {UNIT_FOLDERS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        )}
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
        >
          <option value="semua">Semua Peringkat</option>
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <Trophy className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900 mb-1">
            Tiada Rekod Penyertaan & Pencapaian
          </h3>
          <p className="text-sm text-slate-500 mb-5">
            Belum ada rekod penyertaan atau pencapaian didaftarkan bagi Tahun {year}.
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B3B8C] text-white text-sm font-medium rounded-lg hover:bg-[#082B66] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Rekod Pencapaian Pertama</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Murid & Kelas</th>
                  {!lockedUnit && <th className="py-3 px-4">Unit</th>}
                  <th className="py-3 px-4">Program / Pertandingan</th>
                  <th className="py-3 px-4">Peringkat</th>
                  <th className="py-3 px-4">Keputusan</th>
                  <th className="py-3 px-4">Tarikh</th>
                  {canEdit && <th className="py-3 px-4 text-right">Tindakan</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{item.namaMurid}</p>
                      <p className="text-xs text-slate-500">{item.kelas || '-'}</p>
                    </td>
                    {!lockedUnit && (
                      <td className="py-3 px-4">
                        <p className="text-slate-800">{item.unitName}</p>
                        <p className="text-xs text-slate-500">
                          {getCategoryLabel(item.category)}
                        </p>
                      </td>
                    )}
                    <td className="py-3 px-4">
                      <p className="text-slate-900">{item.namaProgram}</p>
                      {item.catatan && (
                        <p className="text-xs text-slate-500 truncate max-w-xs">
                          {item.catatan}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{item.peringkat}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-medium ${
                          item.pencapaian === 'Johan'
                            ? 'text-emerald-700'
                            : item.pencapaian === 'Naib Johan' ||
                                item.pencapaian === 'Ketiga'
                              ? 'text-[#0B3B8C]'
                              : 'text-slate-600'
                        }`}
                      >
                        {item.pencapaian}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {item.tarikh || '-'}
                    </td>
                    {canEdit && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="p-1.5 text-slate-400 hover:text-slate-800 rounded-md hover:bg-slate-100 cursor-pointer"
                          title="Sunting"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteAchievement(item.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 cursor-pointer ml-1"
                          title="Padam"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <PdfPreviewModal preview={pdfPreview} onClose={() => setPdfPreview(null)} />
    </div>
  );
}
