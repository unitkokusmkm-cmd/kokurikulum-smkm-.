import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  PAJSK_CATEGORIES,
  PAJSK_YEARS,
  SCHOOL_FULL_NAME,
} from '../constants/kokurikulumData';
import type {
  PajskCategory,
  PajskGpsTrend,
  PajskMaterial,
  PajskYear,
} from '../types';
import { PajskGpsChartSection } from './PajskGpsChartSection';
import { PdfPreviewModal, type PdfPreviewSource } from './PdfPreviewModal';
import {
  buildPajskMaterialPdf,
  pdfDocToBytes,
  safeFileSlug,
} from '../utils/pdfGenerator';

interface PajskViewProps {
  materials: PajskMaterial[];
  gpsTrends: PajskGpsTrend[];
  canEdit: boolean;
  onSaveMaterial: (
    material: Omit<PajskMaterial, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteMaterial: (id: string) => Promise<void>;
  onSaveGpsTrend: (
    entry: Omit<PajskGpsTrend, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteGpsTrend: (id: string) => Promise<void>;
}

interface ActiveFolder {
  year: PajskYear;
  category: PajskCategory;
}

interface YearTheme {
  sectionBg: string;
  headerBorder: string;
  iconBg: string;
  cardBg: string;
  cardBorderTop: string;
  folderIconBg: string;
  linkText: string;
  uploadBtn: string;
  tabActive: string;
  tabIdle: string;
}

const YEAR_THEME_MAP: Record<PajskYear, YearTheme> = {
  2023: {
    sectionBg:
      'bg-gradient-to-br from-sky-100/90 via-blue-50/95 to-cyan-100/80 border-sky-300',
    headerBorder: 'border-sky-200/80',
    iconBg: 'bg-sky-500 text-white shadow-xs',
    cardBg:
      'bg-white/90 border-sky-200 hover:border-sky-500 hover:bg-white shadow-xs',
    cardBorderTop: 'border-t-4 border-t-sky-400',
    folderIconBg:
      'bg-sky-100 text-sky-700 group-hover:bg-sky-500 group-hover:text-white',
    linkText: 'text-sky-700',
    uploadBtn: 'bg-sky-100 text-sky-900 hover:bg-sky-600 hover:text-white',
    tabActive: 'bg-sky-600 text-white shadow-sm',
    tabIdle: 'bg-sky-50 text-sky-900 hover:bg-sky-100',
  },
  2024: {
    sectionBg:
      'bg-gradient-to-br from-emerald-100/85 via-teal-50/95 to-green-100/80 border-emerald-300',
    headerBorder: 'border-emerald-200/80',
    iconBg: 'bg-emerald-500 text-white shadow-xs',
    cardBg:
      'bg-white/90 border-emerald-200 hover:border-emerald-500 hover:bg-white shadow-xs',
    cardBorderTop: 'border-t-4 border-t-emerald-400',
    folderIconBg:
      'bg-emerald-100 text-emerald-700 group-hover:bg-emerald-500 group-hover:text-white',
    linkText: 'text-emerald-700',
    uploadBtn:
      'bg-emerald-100 text-emerald-900 hover:bg-emerald-600 hover:text-white',
    tabActive: 'bg-emerald-600 text-white shadow-sm',
    tabIdle: 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100',
  },
  2025: {
    sectionBg:
      'bg-gradient-to-br from-amber-100/90 via-yellow-50/95 to-orange-100/75 border-amber-300',
    headerBorder: 'border-amber-200/80',
    iconBg: 'bg-amber-500 text-white shadow-xs',
    cardBg:
      'bg-white/90 border-amber-200 hover:border-amber-500 hover:bg-white shadow-xs',
    cardBorderTop: 'border-t-4 border-t-amber-400',
    folderIconBg:
      'bg-amber-100 text-amber-700 group-hover:bg-amber-500 group-hover:text-white',
    linkText: 'text-amber-800',
    uploadBtn: 'bg-amber-100 text-amber-900 hover:bg-amber-600 hover:text-white',
    tabActive: 'bg-amber-500 text-slate-950 shadow-sm',
    tabIdle: 'bg-amber-50 text-amber-900 hover:bg-amber-100',
  },
  2026: {
    sectionBg:
      'bg-gradient-to-br from-violet-100/85 via-purple-50/95 to-fuchsia-100/75 border-violet-300',
    headerBorder: 'border-violet-200/80',
    iconBg: 'bg-violet-500 text-white shadow-xs',
    cardBg:
      'bg-white/90 border-violet-200 hover:border-violet-500 hover:bg-white shadow-xs',
    cardBorderTop: 'border-t-4 border-t-violet-400',
    folderIconBg:
      'bg-violet-100 text-violet-700 group-hover:bg-violet-500 group-hover:text-white',
    linkText: 'text-violet-700',
    uploadBtn:
      'bg-violet-100 text-violet-900 hover:bg-violet-600 hover:text-white',
    tabActive: 'bg-violet-600 text-white shadow-sm',
    tabIdle: 'bg-violet-50 text-violet-900 hover:bg-violet-100',
  },
  2027: {
    sectionBg:
      'bg-gradient-to-br from-rose-100/90 via-pink-50/95 to-orange-100/75 border-rose-300',
    headerBorder: 'border-rose-200/80',
    iconBg: 'bg-rose-500 text-white shadow-xs',
    cardBg:
      'bg-white/90 border-rose-200 hover:border-rose-500 hover:bg-white shadow-xs',
    cardBorderTop: 'border-t-4 border-t-rose-400',
    folderIconBg:
      'bg-rose-100 text-rose-700 group-hover:bg-rose-500 group-hover:text-white',
    linkText: 'text-rose-700',
    uploadBtn: 'bg-rose-100 text-rose-900 hover:bg-rose-600 hover:text-white',
    tabActive: 'bg-rose-500 text-white shadow-sm',
    tabIdle: 'bg-rose-50 text-rose-900 hover:bg-rose-100',
  },
};

const MAX_DATA_URL_CHARS = 700000;

function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isRasterImageMime(mime: string): boolean {
  return (
    mime === 'image/jpeg' ||
    mime === 'image/png' ||
    mime === 'image/webp' ||
    mime === 'image/gif'
  );
}

async function processUploadedFile(file: File): Promise<{
  fileName: string;
  fileMimeType: string;
  fileData: string;
}> {
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Saiz fail terlalu besar (melebihi 15 MB).');
  }

  if (file.type.startsWith('image/')) {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Gagal membaca fail gambar.'));
        el.src = objectUrl;
      });

      const encodeAt = (maxDim: number, quality: number): string => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Pelayar tidak menyokong pemprosesan gambar.');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        return canvas.toDataURL('image/jpeg', quality);
      };

      let dataUrl = encodeAt(1400, 0.84);
      if (dataUrl.length > MAX_DATA_URL_CHARS) {
        dataUrl = encodeAt(1100, 0.72);
      }
      if (dataUrl.length > MAX_DATA_URL_CHARS) {
        dataUrl = encodeAt(850, 0.6);
      }
      if (dataUrl.length > MAX_DATA_URL_CHARS) {
        throw new Error(
          'Gambar terlalu besar walaupun selepas dimampatkan. Sila pilih gambar bersaiz lebih kecil atau gunakan pautan luar.'
        );
      }

      return {
        fileName: file.name,
        fileMimeType: 'image/jpeg',
        fileData: dataUrl,
      };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  const allowedExt = /\.(pdf|doc|docx|xls|xlsx|csv|ppt|pptx)$/i;
  const allowedMimes = new Set([
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ]);

  if (!allowedMimes.has(file.type) && !allowedExt.test(file.name)) {
    throw new Error(
      'Format fail tidak disokong. Sila muat naik gambar (JPG/PNG/WEBP) atau dokumen (PDF/Word/Excel/CSV).'
    );
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca fail yang dipilih.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca fail yang dipilih.'));
    reader.readAsDataURL(file);
  });

  if (dataUrl.length > MAX_DATA_URL_CHARS) {
    throw new Error(
      'Saiz dokumen melebihi had muat naik terus (kira-kira 500 KB). Sila kecilkan saiz PDF atau tampal pautan Google Drive pada ruangan Pautan Luar.'
    );
  }

  return {
    fileName: file.name,
    fileMimeType: file.type || 'application/octet-stream',
    fileData: dataUrl,
  };
}

export function PajskView({
  materials,
  gpsTrends,
  canEdit,
  onSaveMaterial,
  onDeleteMaterial,
  onSaveGpsTrend,
  onDeleteGpsTrend,
}: PajskViewProps) {
  const [yearFilter, setYearFilter] = useState<'semua' | PajskYear>('semua');
  const [activeFolder, setActiveFolder] = useState<ActiveFolder | null>(null);

  // Upload / Edit Form State (inside active folder)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<PajskMaterial | null>(null);
  const [formYear, setFormYear] = useState<PajskYear>(2023);
  const [formCategory, setFormCategory] = useState<PajskCategory>('gps_keseluruhan');
  const [tajuk, setTajuk] = useState('');
  const [nilaiGps, setNilaiGps] = useState('');
  const [catatan, setCatatan] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileMimeType, setFileMimeType] = useState('');
  const [fileData, setFileData] = useState('');
  const [readingFile, setReadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Inline Delete Confirmation & Preview Modal
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<PajskMaterial | null>(null);
  const [pdfPreview, setPdfPreview] = useState<PdfPreviewSource | null>(null);
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!previewItem) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewItem(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewItem]);

  const visibleYears = useMemo(
    () =>
      yearFilter === 'semua'
        ? PAJSK_YEARS
        : PAJSK_YEARS.filter((y) => y.year === yearFilter),
    [yearFilter]
  );

  const folderItems = useMemo(() => {
    if (!activeFolder) return [];
    return materials.filter(
      (m) => m.year === activeFolder.year && m.category === activeFolder.category
    );
  }, [materials, activeFolder]);

  const activeYearMeta = useMemo(
    () =>
      activeFolder
        ? PAJSK_YEARS.find((y) => y.year === activeFolder.year) ?? PAJSK_YEARS[0]
        : null,
    [activeFolder]
  );

  const activeCategoryMeta = useMemo(
    () =>
      activeFolder
        ? PAJSK_CATEGORIES.find((c) => c.id === activeFolder.category) ??
          PAJSK_CATEGORIES[0]
        : null,
    [activeFolder]
  );

  const openFolder = (
    year: PajskYear,
    category: PajskCategory,
    openUploadImmediately = false
  ) => {
    setActiveFolder({ year, category });
    setConfirmDeleteId(null);
    if (openUploadImmediately && canEdit) {
      setEditing(null);
      setFormYear(year);
      setFormCategory(category);
      setTajuk('');
      setNilaiGps('');
      setCatatan('');
      setExternalUrl('');
      setFileName('');
      setFileMimeType('');
      setFileData('');
      setFormError(null);
      setIsFormOpen(true);
    } else {
      setIsFormOpen(false);
      setEditing(null);
      setFormError(null);
    }
  };

  const openNewFormInFolder = () => {
    if (!activeFolder) return;
    setEditing(null);
    setFormYear(activeFolder.year);
    setFormCategory(activeFolder.category);
    setTajuk('');
    setNilaiGps('');
    setCatatan('');
    setExternalUrl('');
    setFileName('');
    setFileMimeType('');
    setFileData('');
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (item: PajskMaterial) => {
    setEditing(item);
    setFormYear(item.year);
    setFormCategory(item.category);
    setTajuk(item.tajuk);
    setNilaiGps(item.nilaiGps);
    setCatatan(item.catatan);
    setExternalUrl(item.externalUrl);
    setFileName(item.fileName);
    setFileMimeType(item.fileMimeType);
    setFileData(item.fileData);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setFormError(null);
    setReadingFile(true);
    try {
      const processed = await processUploadedFile(file);
      setFileName(processed.fileName);
      setFileMimeType(processed.fileMimeType);
      setFileData(processed.fileData);
      if (!tajuk.trim()) {
        const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
        setTajuk(baseName.slice(0, 180));
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal memproses fail yang dimuat naik.'
      );
    } finally {
      setReadingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setFormError(null);

    const cleanTajuk = tajuk.trim();
    if (!cleanTajuk) {
      setFormError('Sila masukkan tajuk bahan atau nama laporan.');
      return;
    }

    const cleanUrl = externalUrl.trim();
    if (cleanUrl && !isSafeHttpUrl(cleanUrl)) {
      setFormError('Pautan luar mestilah bermula dengan https:// atau http://.');
      return;
    }

    if (!fileData && !cleanUrl && !nilaiGps.trim() && !catatan.trim()) {
      setFormError(
        'Sila muat naik fail/gambar, atau masukkan nilai GPS, pautan luar, atau catatan.'
      );
      return;
    }

    setSaving(true);
    try {
      await onSaveMaterial(
        {
          id: editing?.id ?? '',
          year: formYear,
          category: formCategory,
          tajuk: cleanTajuk,
          nilaiGps: nilaiGps.trim(),
          catatan: catatan.trim(),
          fileName,
          fileMimeType,
          fileData,
          externalUrl: cleanUrl,
        },
        !editing
      );
      setActiveFolder({ year: formYear, category: formCategory });
      setIsFormOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan bahan PAJSK.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    if (!canEdit) return;
    setDeletingId(id);
    try {
      await onDeleteMaterial(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const isUploadedPdf = (item: PajskMaterial) =>
    Boolean(item.fileData) &&
    (item.fileMimeType === 'application/pdf' ||
      /\.pdf$/i.test(item.fileName || '') ||
      item.fileData.startsWith('data:application/pdf'));

  const handleOpenPdfPreview = async (item: PajskMaterial) => {
    const yearMeta = PAJSK_YEARS.find((y) => y.year === item.year);
    const catMeta = PAJSK_CATEGORIES.find((c) => c.id === item.category);
    const yearLabel = yearMeta ? `${yearMeta.code}) ${yearMeta.label}` : `Tahun ${item.year}`;
    const catLabel = catMeta?.label ?? item.category;
    const baseName = safeFileSlug(item.fileName?.replace(/\.[^/.]+$/, '') || item.tajuk);

    if (isUploadedPdf(item)) {
      setPdfPreview({
        title: item.tajuk,
        subtitle: `${yearLabel} · ${catLabel}`,
        fileName: `${baseName}.pdf`,
        source: item.fileData,
      });
      return;
    }

    setPdfBusyId(item.id);
    try {
      const doc = await buildPajskMaterialPdf(item, yearLabel, catLabel);
      setPdfPreview({
        title: item.tajuk,
        subtitle: `${yearLabel} · ${catLabel}`,
        fileName: `${baseName}.pdf`,
        source: pdfDocToBytes(doc),
      });
    } finally {
      setPdfBusyId(null);
    }
  };

  const handleDownloadPdf = async (item: PajskMaterial) => {
    const yearMeta = PAJSK_YEARS.find((y) => y.year === item.year);
    const catMeta = PAJSK_CATEGORIES.find((c) => c.id === item.category);
    const yearLabel = yearMeta ? `${yearMeta.code}) ${yearMeta.label}` : `Tahun ${item.year}`;
    const catLabel = catMeta?.label ?? item.category;
    const baseName = safeFileSlug(item.fileName?.replace(/\.[^/.]+$/, '') || item.tajuk);

    if (isUploadedPdf(item)) {
      const link = document.createElement('a');
      link.href = item.fileData;
      link.download = `${baseName}.pdf`;
      link.click();
      return;
    }

    setPdfBusyId(item.id);
    try {
      const doc = await buildPajskMaterialPdf(item, yearLabel, catLabel);
      doc.save(`${baseName}.pdf`);
    } finally {
      setPdfBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Main Header */}
      <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#0B3B8C]">
            <Award className="w-5 h-5" />
            <span className="text-xs font-semibold tracking-wide">
              {SCHOOL_FULL_NAME}
            </span>
          </div>
          <h2 className="text-xl font-semibold text-slate-900 mt-1">
            Pentaksiran Aktiviti Jasmani, Sukan &amp; Kokurikulum (PAJSK)
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {canEdit
              ? 'Pilih folder di bawah setiap tahun (2023–2027) untuk memuat naik, menyunting, atau memadam bahan GPS.'
              : 'Pilih folder di bawah setiap tahun (2023–2027) untuk melihat dan memuat turun bahan GPS Kokurikulum.'}
          </p>
        </div>

        <div className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-right">
          <p className="text-xs text-slate-500">Jumlah Bahan (2023–2027)</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#082B66]">
            {materials.length}
          </p>
        </div>
      </div>

      {/* MODE 1: Sports-Themed PAJSK Achievement Chart + All 5 Year Sections & 4 Folders per Year */}
      {!activeFolder && (
        <>
          <PajskGpsChartSection
            gpsTrends={gpsTrends}
            canEdit={canEdit}
            onSaveGpsTrend={onSaveGpsTrend}
            onDeleteGpsTrend={onDeleteGpsTrend}
            onOpenPdfPreview={setPdfPreview}
          />

          {/* Year Filter Tabs */}
          <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setYearFilter('semua')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  yearFilter === 'semua'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua Tahun (2023–2027)
              </button>
              {PAJSK_YEARS.map((y) => {
                const count = materials.filter((m) => m.year === y.year).length;
                const theme = YEAR_THEME_MAP[y.year];
                return (
                  <button
                    key={y.year}
                    type="button"
                    onClick={() => setYearFilter(y.year)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      yearFilter === y.year
                        ? theme.tabActive
                        : theme.tabIdle
                    }`}
                  >
                    {y.code}) {y.label} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stacked Year Sections A) 2023 .. E) 2027 */}
          <div className="space-y-6">
            {visibleYears.map((y) => {
              const yearItems = materials.filter((m) => m.year === y.year);
              const theme = YEAR_THEME_MAP[y.year];
              return (
                <section
                  key={y.year}
                  className={`backdrop-blur-sm border rounded-xl p-6 space-y-5 shadow-sm ${theme.sectionBg}`}
                >
                  <div className={`flex flex-wrap items-center justify-between gap-3 border-b pb-4 ${theme.headerBorder}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${theme.iconBg}`}>
                        <Folder className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {y.code}) {y.label}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          <span className="font-mono tabular-nums">
                            4 folder pencapaian GPS
                          </span>{' '}
                          ·{' '}
                          <span className="font-mono tabular-nums">
                            {yearItems.length} bahan dimuat naik
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 4 Folders inside this Year */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {PAJSK_CATEGORIES.map((cat) => {
                      const catItems = yearItems.filter((m) => m.category === cat.id);
                      const latestGps = catItems.find((m) => m.nilaiGps)?.nilaiGps;
                      const FolderIcon = catItems.length > 0 ? FolderOpen : Folder;

                      return (
                        <div
                          key={`${y.year}_${cat.id}`}
                          className={`border rounded-lg p-4 transition-all flex flex-col justify-between gap-4 ${theme.cardBg} ${theme.cardBorderTop}`}
                        >
                          <button
                            type="button"
                            onClick={() => openFolder(y.year, cat.id)}
                            className="text-left space-y-2 cursor-pointer group"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${theme.folderIconBg}`}>
                                <FolderIcon className="w-4 h-4" />
                              </div>
                              <span className="text-xs font-mono tabular-nums text-slate-600 font-medium">
                                {catItems.length} bahan
                              </span>
                            </div>

                            <div>
                              <h4 className="text-xs font-bold text-slate-900 group-hover:text-[#0B3B8C] leading-snug transition-colors">
                                {cat.label}
                              </h4>
                              <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                                {latestGps
                                  ? `GPS direkod: ${latestGps}`
                                  : catItems.length > 0
                                    ? `${catItems.length} fail dalam folder`
                                    : 'Folder masih kosong'}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200/70">
                            <button
                              type="button"
                              onClick={() => openFolder(y.year, cat.id)}
                              className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer ${theme.linkText}`}
                            >
                              <span>Buka Folder</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>

                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openFolder(y.year, cat.id, true)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${theme.uploadBtn}`}
                              >
                                <Plus className="w-3 h-3" />
                                <span>Muat Naik</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}

      {/* MODE 2: Inside a Specific Year + GPS Folder */}
      {activeFolder && activeYearMeta && activeCategoryMeta && (
        <div className="space-y-5">
          {/* Breadcrumb & Back Navigation */}
          <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => {
                  setActiveFolder(null);
                  setIsFormOpen(false);
                  setConfirmDeleteId(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Senarai Folder</span>
              </button>
              <div className="flex items-center gap-1.5 text-slate-500">
                <span>PAJSK</span>
                <span>/</span>
                <span className="font-medium text-slate-700">
                  {activeYearMeta.code}) {activeYearMeta.label}
                </span>
                <span>/</span>
                <span className="font-semibold text-[#0B3B8C]">
                  {activeCategoryMeta.label}
                </span>
              </div>
            </div>

            {/* Quick Year Switcher inside Folder View */}
            <div className="flex flex-wrap items-center gap-1">
              {PAJSK_YEARS.map((y) => {
                const theme = YEAR_THEME_MAP[y.year];
                return (
                  <button
                    key={y.year}
                    type="button"
                    onClick={() => openFolder(y.year, activeFolder.category)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      y.year === activeFolder.year
                        ? theme.tabActive
                        : theme.tabIdle
                    }`}
                  >
                    {y.code}) {y.year}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Folder Tabs for the 4 Folders within Selected Year */}
          <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {PAJSK_CATEGORIES.map((cat) => {
                const count = materials.filter(
                  (m) => m.year === activeFolder.year && m.category === cat.id
                ).length;
                const isSelected = cat.id === activeFolder.category;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => openFolder(activeFolder.year, cat.id)}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#0B3B8C] border-[#0B3B8C] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white hover:border-[#0B3B8C]/50'
                    }`}
                  >
                    <span className="text-xs font-semibold truncate">{cat.label}</span>
                    <span
                      className={`text-xs font-mono tabular-nums shrink-0 ${
                        isSelected ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Folder Workspace Card */}
          <section className={`backdrop-blur-sm border rounded-xl overflow-hidden ${YEAR_THEME_MAP[activeFolder.year].sectionBg}`}>
            <div className={`px-6 py-5 border-b bg-white/60 flex flex-wrap items-center justify-between gap-4 ${YEAR_THEME_MAP[activeFolder.year].headerBorder}`}>
              <div className="flex items-start gap-3">
                <div className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${YEAR_THEME_MAP[activeFolder.year].iconBg}`}>
                  <FolderOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {activeYearMeta.code}) {activeYearMeta.label} · {activeCategoryMeta.label}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeCategoryMeta.description} ·{' '}
                    <span className="font-mono tabular-nums">
                      {folderItems.length} bahan dalam folder ini
                    </span>
                  </p>
                </div>
              </div>

              {canEdit && (
                <button
                  type="button"
                  onClick={openNewFormInFolder}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B3B8C] text-white text-sm font-medium rounded-lg hover:bg-[#082B66] transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Muat Naik Bahan ke Folder Ini</span>
                </button>
              )}
            </div>

            <div className="p-6 space-y-6">
              {/* Upload / Edit Form inside Folder */}
              {canEdit && isFormOpen && (
                <form
                  onSubmit={handleSubmit}
                  className="bg-slate-50/70 border border-[#0B3B8C]/30 rounded-xl p-5 space-y-5"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">
                        {editing
                          ? 'Sunting Bahan dalam Folder'
                          : 'Muat Naik Bahan Baharu ke Folder'}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Muat naik gambar laporan, PDF, dokumen Excel/Word atau tampal pautan bahan.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsFormOpen(false);
                        setEditing(null);
                      }}
                      className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-white cursor-pointer"
                      aria-label="Tutup borang"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {formError && (
                    <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3.5 py-2.5">
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Folder Tahun
                      </label>
                      <select
                        value={formYear}
                        onChange={(e) => setFormYear(Number(e.target.value) as PajskYear)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0B3B8C]"
                      >
                        {PAJSK_YEARS.map((y) => (
                          <option key={y.year} value={y.year}>
                            {y.code}) {y.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Folder Kategori GPS
                      </label>
                      <select
                        value={formCategory}
                        onChange={(e) => setFormCategory(e.target.value as PajskCategory)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0B3B8C]"
                      >
                        {PAJSK_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Tajuk Bahan / Laporan
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={200}
                        value={tajuk}
                        onChange={(e) => setTajuk(e.target.value)}
                        placeholder={`Cth: Laporan ${activeCategoryMeta.label} ${activeFolder.year}`}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0B3B8C]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nilai / Skor GPS (Pilihan)
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={nilaiGps}
                        onChange={(e) => setNilaiGps(e.target.value)}
                        placeholder="Cth: 1.85"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B3B8C]"
                      />
                    </div>
                  </div>

                  {/* File Picker Zone */}
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-slate-700">
                      Muat Naik Fail / Gambar (JPG, PNG, PDF, Word, Excel)
                    </label>
                    <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 bg-white flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 text-[#0B3B8C]">
                          {fileData && isRasterImageMime(fileMimeType) ? (
                            <ImageIcon className="w-5 h-5" />
                          ) : (
                            <FileText className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          {fileData ? (
                            <>
                              <p className="text-sm font-medium text-slate-900 truncate">
                                {fileName || 'Fail dilampirkan'}
                              </p>
                              <p className="text-xs text-emerald-700">
                                Fail sedia untuk disimpan
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="text-sm font-medium text-slate-700">
                                Pilih fail laporan atau gambar carta GPS
                              </p>
                              <p className="text-xs text-slate-500">
                                Gambar dimampatkan secara automatik; dokumen terus sehingga 500 KB.
                              </p>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            void handleFileChange(file);
                          }}
                        />
                        <button
                          type="button"
                          disabled={readingFile}
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-100 cursor-pointer disabled:opacity-60"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#0B3B8C]" />
                          <span>
                            {readingFile
                              ? 'Memproses...'
                              : fileData
                                ? 'Tukar Fail'
                                : 'Pilih Fail'}
                          </span>
                        </button>
                        {fileData && (
                          <button
                            type="button"
                            onClick={() => {
                              setFileName('');
                              setFileMimeType('');
                              setFileData('');
                            }}
                            className="px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            Buang Fail
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Pautan Luar / Google Drive (Pilihan)
                      </label>
                      <input
                        type="url"
                        maxLength={500}
                        value={externalUrl}
                        onChange={(e) => setExternalUrl(e.target.value)}
                        placeholder="https://drive.google.com/..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0B3B8C]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Catatan / Rumusan (Pilihan)
                      </label>
                      <input
                        type="text"
                        maxLength={1000}
                        value={catatan}
                        onChange={(e) => setCatatan(e.target.value)}
                        placeholder="Cth: Peningkatan sebanyak 0.12 berbanding tahun lepas"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0B3B8C]"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        setIsFormOpen(false);
                        setEditing(null);
                      }}
                      className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={saving || readingFile}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0B3B8C] text-white text-sm font-medium rounded-lg hover:bg-[#082B66] disabled:opacity-60 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        {saving
                          ? 'Menyimpan...'
                          : editing
                            ? 'Kemaskini Bahan'
                            : 'Simpan ke Folder'}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* Folder Contents */}
              {folderItems.length === 0 ? (
                <div className="border border-dashed border-slate-300 rounded-xl p-10 text-center bg-slate-50/50 space-y-3">
                  <FileSpreadsheet className="w-9 h-9 text-slate-300 mx-auto" />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Folder ini masih kosong
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {canEdit
                        ? `Klik butang di bawah untuk memuat naik bahan ke dalam folder ${activeCategoryMeta.label} (${activeYearMeta.label}).`
                        : `Belum ada bahan dimuat naik ke dalam folder ${activeCategoryMeta.label} (${activeYearMeta.label}).`}
                    </p>
                  </div>
                  {canEdit && !isFormOpen && (
                    <button
                      type="button"
                      onClick={openNewFormInFolder}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0B3B8C] text-white text-xs font-semibold rounded-lg hover:bg-[#082B66] transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Muat Naik Bahan Pertama</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {folderItems.map((item) => {
                    const isImage =
                      Boolean(item.fileData) && isRasterImageMime(item.fileMimeType);
                    const isPdf = isUploadedPdf(item);
                    const hasSafeUrl = isSafeHttpUrl(item.externalUrl);

                    return (
                      <article
                        key={item.id}
                        className="border border-slate-200 rounded-xl p-4 bg-white space-y-3 flex flex-col justify-between"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h4 className="text-sm font-semibold text-slate-900 break-words">
                                {item.tajuk}
                              </h4>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                                {item.nilaiGps && (
                                  <span className="font-mono font-semibold text-[#0B3B8C] tabular-nums">
                                    GPS: {item.nilaiGps}
                                  </span>
                                )}
                                {item.nilaiGps && item.fileName && (
                                  <span aria-hidden="true">·</span>
                                )}
                                {item.fileName && (
                                  <span className="truncate max-w-[220px]">
                                    {item.fileName}
                                  </span>
                                )}
                              </div>
                              {item.catatan && (
                                <p className="text-xs text-slate-600 mt-1.5 break-words">
                                  {item.catatan}
                                </p>
                              )}
                            </div>

                            {canEdit && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openEditForm(item)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 hover:text-[#0B3B8C] rounded-md transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-md transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Padam</span>
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Inline Delete Confirmation */}
                          {canEdit && confirmDeleteId === item.id && (
                            <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-medium text-red-800">
                                Padam bahan ini secara kekal?
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded cursor-pointer"
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingId === item.id}
                                  onClick={() => void handleConfirmDelete(item.id)}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer disabled:opacity-60"
                                >
                                  {deletingId === item.id
                                    ? 'Memadam...'
                                    : 'Ya, Padam'}
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Inline Image Preview */}
                          {isImage && (
                            <div
                              onClick={() => setPreviewItem(item)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setPreviewItem(item);
                                }
                              }}
                              className="rounded-lg border border-slate-200 bg-slate-50 overflow-hidden cursor-pointer"
                            >
                              <img
                                src={item.fileData}
                                alt={item.tajuk}
                                referrerPolicy="no-referrer"
                                className="w-full max-h-60 object-contain mx-auto bg-white"
                              />
                              <div className="px-3 py-1.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
                                <span className="truncate">
                                  {item.fileName || 'Gambar GPS'}
                                </span>
                                <span className="inline-flex items-center gap-1 font-medium text-[#0B3B8C] shrink-0">
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Besarkan</span>
                                </span>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Document / PDF / Download / External Link Actions */}
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            disabled={pdfBusyId === item.id}
                            onClick={() => void handleOpenPdfPreview(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#0B3B8C]" />
                            <span>
                              {pdfBusyId === item.id ? 'Menjana...' : 'Paparan PDF'}
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={pdfBusyId === item.id}
                            onClick={() => void handleDownloadPdf(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0B3B8C] hover:bg-[#082B66] text-white rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Muat Turun PDF</span>
                          </button>

                          {item.fileData && !isPdf && (
                            <a
                              href={item.fileData}
                              download={item.fileName || `${item.tajuk}.dat`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
                            >
                              <Download className="w-3.5 h-3.5 text-slate-500" />
                              <span>Fail Asal</span>
                            </a>
                          )}

                          {hasSafeUrl && (
                            <a
                              href={item.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-[#0B3B8C] rounded-lg"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Buka Pautan</span>
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Preview Modal for Images */}
      {previewItem && isRasterImageMime(previewItem.fileMimeType) && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex items-start sm:items-center justify-center"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-4xl w-full max-h-[90dvh] my-auto flex flex-col overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 bg-white">
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-slate-900 truncate">
                  {previewItem.tajuk}
                </h4>
                <p className="text-xs text-slate-500">
                  Tahun {previewItem.year}
                  {previewItem.nilaiGps ? ` · GPS: ${previewItem.nilaiGps}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf(previewItem)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0B3B8C] text-white rounded-lg hover:bg-[#082B66] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Muat Turun PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
                  aria-label="Tutup pratonton"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-y-auto overflow-x-auto flex-1 min-h-0 bg-slate-100 overscroll-contain">
              <div className="min-h-full flex flex-col items-center justify-start gap-4">
                <img
                  src={previewItem.fileData}
                  alt={previewItem.tajuk}
                  referrerPolicy="no-referrer"
                  className="max-w-full h-auto rounded-lg bg-white shadow-sm my-auto"
                />
                {previewItem.catatan && (
                  <div className="w-full bg-white border border-slate-200 rounded-lg p-3 text-xs text-slate-700">
                    {previewItem.catatan}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reliable Multi-Page PDF Preview Modal */}
      <PdfPreviewModal preview={pdfPreview} onClose={() => setPdfPreview(null)} />
    </div>
  );
}
