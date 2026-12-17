import { useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { jsPDF } from 'jspdf';
import {
  Check,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Link2,
  Loader2,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Circular } from '../types';
import { PdfPreviewModal, type PdfPreviewSource } from './PdfPreviewModal';
import {
  buildCircularItemPdf,
  buildPekelilingPdf,
  pdfDocToBytes,
  safeFileSlug,
} from '../utils/pdfGenerator';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PekelilingViewProps {
  circulars: Circular[];
  canEdit: boolean;
  onSaveCircular: (
    c: Omit<Circular, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteCircular: (id: string) => Promise<void>;
  onSeedDefault: () => Promise<void>;
}

const MAX_DATA_URL_CHARS = 700000;

const SPI_CARD_THEMES: Array<{
  cardBg: string;
  iconBg: string;
  divider: string;
  metaText: string;
}> = [
  {
    cardBg: 'bg-gradient-to-br from-sky-100/95 via-blue-50/95 to-cyan-100/85 border-sky-300 border-l-4 border-l-sky-500',
    iconBg: 'bg-sky-500 text-white shadow-xs',
    divider: 'border-sky-200/80',
    metaText: 'text-sky-900',
  },
  {
    cardBg: 'bg-gradient-to-br from-emerald-100/95 via-teal-50/95 to-green-100/85 border-emerald-300 border-l-4 border-l-emerald-500',
    iconBg: 'bg-emerald-600 text-white shadow-xs',
    divider: 'border-emerald-200/80',
    metaText: 'text-emerald-900',
  },
  {
    cardBg: 'bg-gradient-to-br from-amber-100/95 via-yellow-50/95 to-orange-100/85 border-amber-300 border-l-4 border-l-amber-500',
    iconBg: 'bg-amber-500 text-white shadow-xs',
    divider: 'border-amber-200/80',
    metaText: 'text-amber-950',
  },
  {
    cardBg: 'bg-gradient-to-br from-rose-100/95 via-pink-50/95 to-orange-100/80 border-rose-300 border-l-4 border-l-rose-500',
    iconBg: 'bg-rose-500 text-white shadow-xs',
    divider: 'border-rose-200/80',
    metaText: 'text-rose-900',
  },
  {
    cardBg: 'bg-gradient-to-br from-violet-100/95 via-purple-50/95 to-fuchsia-100/80 border-violet-300 border-l-4 border-l-violet-500',
    iconBg: 'bg-violet-600 text-white shadow-xs',
    divider: 'border-violet-200/80',
    metaText: 'text-violet-900',
  },
  {
    cardBg: 'bg-gradient-to-br from-orange-100/95 via-amber-50/95 to-rose-100/80 border-orange-300 border-l-4 border-l-orange-500',
    iconBg: 'bg-orange-500 text-white shadow-xs',
    divider: 'border-orange-200/80',
    metaText: 'text-orange-950',
  },
  {
    cardBg: 'bg-gradient-to-br from-lime-100/95 via-emerald-50/95 to-yellow-100/85 border-lime-300 border-l-4 border-l-lime-600',
    iconBg: 'bg-lime-600 text-white shadow-xs',
    divider: 'border-lime-200/80',
    metaText: 'text-lime-950',
  },
  {
    cardBg: 'bg-gradient-to-br from-cyan-100/95 via-sky-50/95 to-teal-100/85 border-cyan-300 border-l-4 border-l-cyan-600',
    iconBg: 'bg-cyan-600 text-white shadow-xs',
    divider: 'border-cyan-200/80',
    metaText: 'text-cyan-950',
  },
  {
    cardBg: 'bg-gradient-to-br from-fuchsia-100/95 via-pink-50/95 to-rose-100/85 border-fuchsia-300 border-l-4 border-l-fuchsia-500',
    iconBg: 'bg-fuchsia-600 text-white shadow-xs',
    divider: 'border-fuchsia-200/80',
    metaText: 'text-fuchsia-950',
  },
  {
    cardBg: 'bg-gradient-to-br from-indigo-100/95 via-blue-50/95 to-violet-100/85 border-indigo-300 border-l-4 border-l-indigo-500',
    iconBg: 'bg-indigo-600 text-white shadow-xs',
    divider: 'border-indigo-200/80',
    metaText: 'text-indigo-950',
  },
];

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

function isRasterImageMime(mime?: string): boolean {
  return (
    mime === 'image/jpeg' ||
    mime === 'image/png' ||
    mime === 'image/webp' ||
    mime === 'image/gif'
  );
}

function isUploadedPdf(item: Circular): boolean {
  return (
    Boolean(item.fileData) &&
    (item.fileMimeType === 'application/pdf' ||
      /\.pdf$/i.test(item.fileName || '') ||
      Boolean(item.fileData?.startsWith('data:application/pdf')))
  );
}

function buildGoogleSearchUrl(query: string): string {
  const clean = query.trim() || 'Surat Pekeliling Ikhtisas Kokurikulum KPM';
  return `https://www.google.com/search?q=${encodeURIComponent(clean)}`;
}

function deriveTitleFromFile(fileName: string): string {
  const clean = fileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return (clean || 'Dokumen SPI').slice(0, 260);
}

function deriveRefFromTitle(title: string): string {
  const spiMatch = title.match(/SPI\s*(?:Bil\.?)?\s*\d+\s*\/\s*\d{4}/i);
  if (spiMatch) return spiMatch[0].slice(0, 120);
  return 'SPI';
}

async function compressPdfDataUrl(
  bytes: Uint8Array,
  maxChars: number
): Promise<string> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes) });
  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;

  const presets = [
    { scale: 1.25, quality: 0.72 },
    { scale: 1.0, quality: 0.58 },
    { scale: 0.8, quality: 0.46 },
    { scale: 0.65, quality: 0.36 },
    { scale: 0.52, quality: 0.28 },
    { scale: 0.4, quality: 0.22 },
  ];

  for (const preset of presets) {
    let doc: jsPDF | null = null;
    for (let p = 1; p <= numPages; p += 1) {
      const page = await pdfDoc.getPage(p);
      const viewport = page.getViewport({ scale: preset.scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Kanvas pelayar tidak tersedia.');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;

      const imgData = canvas.toDataURL('image/jpeg', preset.quality);
      const pageWmm = (viewport.width * 25.4) / 96;
      const pageHmm = (viewport.height * 25.4) / 96;
      const orientation = pageWmm > pageHmm ? 'landscape' : 'portrait';

      if (!doc) {
        doc = new jsPDF({
          orientation,
          unit: 'mm',
          format: [pageWmm, pageHmm],
          compress: true,
        });
      } else {
        doc.addPage([pageWmm, pageHmm], orientation);
      }
      doc.addImage(imgData, 'JPEG', 0, 0, pageWmm, pageHmm);
    }

    if (doc) {
      const outDataUrl = doc.output('datauristring');
      if (outDataUrl.length <= maxChars) {
        return outDataUrl;
      }
    }
  }

  throw new Error(
    'Saiz fail PDF terlalu besar walaupun selepas dimampatkan. Sila kecilkan saiz PDF atau simpan sebagai pautan URL.'
  );
}

async function processUploadedSpiFile(file: File): Promise<{
  fileName: string;
  fileMimeType: string;
  fileData: string;
}> {
  if (file.size > 20 * 1024 * 1024) {
    throw new Error(`Fail "${file.name}" terlalu besar (melebihi 20 MB).`);
  }

  if (file.type.startsWith('image/')) {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error(`Gagal membaca gambar "${file.name}".`));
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
        if (!ctx) {
          throw new Error('Pelayar tidak menyokong pemprosesan gambar.');
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        return canvas.toDataURL('image/jpeg', quality);
      };

      let dataUrl = encodeAt(1400, 0.84);
      if (dataUrl.length > MAX_DATA_URL_CHARS) dataUrl = encodeAt(1100, 0.72);
      if (dataUrl.length > MAX_DATA_URL_CHARS) dataUrl = encodeAt(850, 0.6);
      if (dataUrl.length > MAX_DATA_URL_CHARS) {
        throw new Error(`Gambar "${file.name}" masih melebihi had saiz selepas dimampatkan.`);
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

  const isPdfFile =
    file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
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
      `Format fail "${file.name}" tidak disokong. Sila muat naik fail PDF, gambar, atau dokumen Word/Excel.`
    );
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error(`Gagal membaca fail "${file.name}".`));
      }
    };
    reader.onerror = () => reject(new Error(`Gagal membaca fail "${file.name}".`));
    reader.readAsDataURL(file);
  });

  if (dataUrl.length <= MAX_DATA_URL_CHARS) {
    return {
      fileName: file.name,
      fileMimeType: isPdfFile
        ? 'application/pdf'
        : file.type || 'application/octet-stream',
      fileData: dataUrl,
    };
  }

  if (isPdfFile) {
    const buffer = await file.arrayBuffer();
    const compressedDataUrl = await compressPdfDataUrl(
      new Uint8Array(buffer),
      MAX_DATA_URL_CHARS
    );
    return {
      fileName: file.name,
      fileMimeType: 'application/pdf',
      fileData: compressedDataUrl,
    };
  }

  throw new Error(
    `Fail "${file.name}" melebihi had saiz muat naik terus (500 KB). Sila simpan dalam format PDF atau gunakan pautan Google.`
  );
}

export function PekelilingView({
  circulars,
  canEdit,
  onSaveCircular,
  onDeleteCircular,
  onSeedDefault,
}: PekelilingViewProps) {
  const [search, setSearch] = useState('');
  const [googleQuery, setGoogleQuery] = useState(
    'Surat Pekeliling Ikhtisas Kokurikulum KPM'
  );

  // Direct multi-PDF upload state (no extra metadata form needed)
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Optional simple Google link saver (only URL, no extra metadata form)
  const [showUrlBar, setShowUrlBar] = useState(false);
  const [quickUrl, setQuickUrl] = useState('');
  const [savingUrl, setSavingUrl] = useState(false);

  // Optional inline quick-rename for uploaded file title
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [savingRename, setSavingRename] = useState(false);

  const [seeding, setSeeding] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [pdfBusy, setPdfBusy] = useState(false);
  const [itemPdfBusyId, setItemPdfBusyId] = useState<string | null>(null);
  const [pdfPreview, setPdfPreview] = useState<PdfPreviewSource | null>(null);
  const [previewItem, setPreviewItem] = useState<Circular | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const filtered = useMemo(() => {
    return circulars.filter((c) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        c.tajuk.toLowerCase().includes(q) ||
        c.noRujukan.toLowerCase().includes(q) ||
        c.ringkasan.toLowerCase().includes(q) ||
        (c.fileName ?? '').toLowerCase().includes(q)
      );
    });
  }, [circulars, search]);

  const handleDirectUploadFiles = async (fileList: FileList | File[]) => {
    if (!canEdit) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setUploadingFiles(true);
    try {
      for (const file of files) {
        try {
          const processed = await processUploadedSpiFile(file);
          const autoTitle = deriveTitleFromFile(file.name);
          const autoRef = deriveRefFromTitle(autoTitle);

          await onSaveCircular(
            {
              id: '',
              year: 2026,
              noRujukan: autoRef,
              tajuk: autoTitle,
              tarikh: '',
              kategori: 'SPI KPM',
              ringkasan: '',
              pautan: '',
              fileName: processed.fileName,
              fileMimeType: processed.fileMimeType,
              fileData: processed.fileData,
            },
            true
          );
        } catch {
          // Skip individual file failures silently without displaying banner boxes
        }
      }
    } finally {
      setUploadingFiles(false);
    }
  };

  const handleSaveQuickUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;

    const cleanUrl = quickUrl.trim();
    if (!isSafeHttpUrl(cleanUrl)) {
      return;
    }

    let derivedTitle = 'Pautan SPI Kokurikulum';
    try {
      const parsed = new URL(cleanUrl);
      const lastSeg = decodeURIComponent(
        parsed.pathname.split('/').filter(Boolean).pop() || ''
      )
        .replace(/\.[^/.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .trim();
      derivedTitle = lastSeg
        ? lastSeg.slice(0, 260)
        : `SPI (${parsed.hostname})`;
    } catch {
      derivedTitle = 'Pautan SPI Kokurikulum';
    }

    setSavingUrl(true);
    try {
      await onSaveCircular(
        {
          id: '',
          year: 2026,
          noRujukan: deriveRefFromTitle(derivedTitle),
          tajuk: derivedTitle,
          tarikh: '',
          kategori: 'SPI KPM',
          ringkasan: '',
          pautan: cleanUrl,
          fileName: '',
          fileMimeType: '',
          fileData: '',
        },
        true
      );
      setQuickUrl('');
      setShowUrlBar(false);
    } finally {
      setSavingUrl(false);
    }
  };

  const handleSaveRename = async (item: Circular) => {
    if (!canEdit) return;
    const cleanTitle = renameText.trim();
    if (!cleanTitle) return;
    setSavingRename(true);
    try {
      await onSaveCircular(
        {
          id: item.id,
          year: item.year,
          noRujukan: item.noRujukan,
          tajuk: cleanTitle,
          tarikh: item.tarikh,
          kategori: item.kategori,
          ringkasan: item.ringkasan,
          pautan: item.pautan,
          fileName: item.fileName ?? '',
          fileMimeType: item.fileMimeType ?? '',
          fileData: item.fileData ?? '',
        },
        false
      );
      setRenamingId(null);
      setRenameText('');
    } finally {
      setSavingRename(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    if (!canEdit) return;
    setDeletingId(id);
    try {
      await onDeleteCircular(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedDefault();
    } finally {
      setSeeding(false);
    }
  };

  const handleOpenListPdf = async () => {
    setPdfBusy(true);
    try {
      const doc = await buildPekelilingPdf(filtered);
      setPdfPreview({
        title: 'Senarai Pekeliling & SPI',
        subtitle: `${filtered.length} dokumen`,
        fileName: 'senarai_pekeliling_spi_smk_mergong.pdf',
        source: pdfDocToBytes(doc),
      });
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDownloadListPdf = async () => {
    setPdfBusy(true);
    try {
      const doc = await buildPekelilingPdf(filtered);
      doc.save('senarai_pekeliling_spi_smk_mergong.pdf');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleOpenItemPdfPreview = async (item: Circular) => {
    const baseName = safeFileSlug(
      item.fileName?.replace(/\.[^/.]+$/, '') || item.tajuk
    );

    if (isUploadedPdf(item) && item.fileData) {
      setPdfPreview({
        title: item.tajuk,
        subtitle: item.fileName || 'Dokumen PDF SPI',
        fileName: `${baseName}.pdf`,
        source: item.fileData,
      });
      return;
    }

    setItemPdfBusyId(item.id);
    try {
      const doc = await buildCircularItemPdf(item);
      setPdfPreview({
        title: item.tajuk,
        subtitle: item.noRujukan !== 'SPI' ? item.noRujukan : item.kategori,
        fileName: `${baseName}.pdf`,
        source: pdfDocToBytes(doc),
      });
    } finally {
      setItemPdfBusyId(null);
    }
  };

  const handleDownloadItemPdf = async (item: Circular) => {
    const baseName = safeFileSlug(
      item.fileName?.replace(/\.[^/.]+$/, '') || item.tajuk
    );

    if (isUploadedPdf(item) && item.fileData) {
      const link = document.createElement('a');
      link.href = item.fileData;
      link.download = `${baseName}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      return;
    }

    setItemPdfBusyId(item.id);
    try {
      const doc = await buildCircularItemPdf(item);
      doc.save(`${baseName}.pdf`);
    } finally {
      setItemPdfBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Action Options (Direct PDF Upload OR Search on Google) */}
      <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Pekeliling &amp; Surat Pekeliling Ikhtisas (SPI)
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Senarai semua dokumen SPI kokurikulum sekolah. Muat naik terus fail PDF anda atau cari rujukan di Google.{' '}
              <span className="font-mono tabular-nums font-semibold text-[#0B3B8C]">
                ({circulars.length} dokumen)
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={pdfBusy}
              onClick={() => void handleOpenListPdf()}
              className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-300 bg-white text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              <Eye className="w-4 h-4 text-[#0B3B8C]" />
              <span>Paparan Senarai PDF</span>
            </button>
            <button
              type="button"
              disabled={pdfBusy}
              onClick={() => void handleDownloadListPdf()}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#0B3B8C] text-white text-sm font-medium rounded-lg hover:bg-[#082B66] disabled:opacity-60 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{pdfBusy ? 'Menjana...' : 'Muat Turun Senarai PDF'}</span>
            </button>
          </div>
        </div>

        {/* Two Direct Options: Upload PDF directly (no fields) OR Search on Google */}
        <div
          className={`grid grid-cols-1 ${
            canEdit ? 'lg:grid-cols-2' : ''
          } gap-4`}
        >
          {canEdit && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) {
                  void handleDirectUploadFiles(e.dataTransfer.files);
                }
              }}
              className={`border-2 border-dashed rounded-xl p-4 transition-colors flex flex-col justify-between gap-3 ${
                isDragging
                  ? 'border-[#0B3B8C] bg-blue-50/70'
                  : 'border-slate-300 bg-slate-50/70'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#0B3B8C] text-white flex items-center justify-center shrink-0">
                  {uploadingFiles ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Upload className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    Pilihan 1: Muat Naik Terus PDF / Fail SPI
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pilih satu atau banyak fail PDF sekaligus — terus disimpan tanpa perlu isi borang tambahan.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,application/pdf,image/*,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx"
                  className="hidden"
                  onChange={(e) => {
                    const selected = e.target.files;
                    if (selected && selected.length > 0) {
                      void handleDirectUploadFiles(selected);
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingFiles}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B3B8C] text-white text-xs font-semibold rounded-lg hover:bg-[#082B66] disabled:opacity-60 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploadingFiles
                      ? 'Sedang Memuat Naik...'
                      : 'Pilih & Muat Naik PDF SPI'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowUrlBar((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5 text-[#0B3B8C]" />
                  <span>Tampal Pautan URL</span>
                </button>
              </div>
            </div>
          )}

          {/* Option 2: Search on Google */}
          <div className="border border-emerald-200 rounded-xl p-4 bg-gradient-to-br from-emerald-50/90 via-white to-amber-50/70 flex flex-col justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
                <Globe className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  {canEdit ? 'Pilihan 2: Cari SPI di Google' : 'Cari SPI di Google'}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Taip kata kunci atau nombor SPI untuk mencari dokumen rasmi KPM terus di Google.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={googleQuery}
                onChange={(e) => setGoogleQuery(e.target.value)}
                placeholder="Cth: SPI Bil 2 2007 Kokurikulum PDF"
                className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <a
                href={buildGoogleSearchUrl(googleQuery)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 transition-colors shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Cari di Google</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Optional 1-field URL bar when user finds a link on Google */}
        {canEdit && showUrlBar && (
          <form
            onSubmit={handleSaveQuickUrl}
            className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <input
              type="url"
              required
              maxLength={500}
              value={quickUrl}
              onChange={(e) => setQuickUrl(e.target.value)}
              placeholder="Tampal pautan dokumen SPI daripada Google (https://...)"
              className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={savingUrl}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0B3B8C] text-white text-xs font-semibold rounded-lg hover:bg-[#082B66] disabled:opacity-60 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{savingUrl ? 'Menyimpan...' : 'Simpan Pautan'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowUrlBar(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

      </div>

      {/* Filter Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari dalam senarai dokumen SPI yang dimuat naik..."
          className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg"
        />
      </div>

      {/* Unified SPI List */}
      {filtered.length === 0 ? (
        <div className="bg-white/95 border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <FileText className="w-9 h-9 text-slate-300 mx-auto" />
          <div>
            <h3 className="text-base font-semibold text-slate-900 mb-1">
              Tiada Dokumen SPI Ditemui
            </h3>
            <p className="text-sm text-slate-500">
              {canEdit
                ? 'Klik butang di atas untuk memuat naik terus fail PDF SPI anda atau mencari rujukan di Google.'
                : 'Belum ada dokumen SPI dimuat naik oleh unit kokurikulum.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {canEdit && (
              <button
                type="button"
                disabled={uploadingFiles}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B3B8C] text-white text-sm font-medium rounded-lg hover:bg-[#082B66] cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Muat Naik PDF SPI</span>
              </button>
            )}
            <a
              href={buildGoogleSearchUrl(googleQuery)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 border border-emerald-300 bg-emerald-50 text-emerald-900 text-sm font-semibold rounded-lg hover:bg-emerald-100"
            >
              <Globe className="w-4 h-4 text-emerald-700" />
              <span>Cari SPI di Google</span>
            </a>
            {canEdit && circulars.length === 0 && (
              <button
                type="button"
                onClick={() => void handleSeed()}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 bg-white text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#0B3B8C]" />
                <span>{seeding ? 'Memuatkan...' : 'Muat Rujukan Asas SPI'}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item, idx) => {
            const hasImage =
              Boolean(item.fileData) && isRasterImageMime(item.fileMimeType);
            const hasPdf = isUploadedPdf(item);
            const hasSafeUrl = isSafeHttpUrl(item.pautan);
            const itemGoogleUrl = buildGoogleSearchUrl(
              `${item.noRujukan !== 'SPI' ? item.noRujukan : ''} ${item.tajuk} KPM`.trim()
            );
            const isCustomRef = item.noRujukan && item.noRujukan !== 'SPI';
            const theme = SPI_CARD_THEMES[idx % SPI_CARD_THEMES.length];

            return (
              <article
                key={item.id}
                className={`backdrop-blur-sm border rounded-xl p-5 space-y-3.5 shadow-xs ${theme.cardBg}`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0 max-w-3xl">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${theme.iconBg}`}>
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="space-y-1 min-w-0 flex-1">
                      {canEdit && renamingId === item.id ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            maxLength={280}
                            value={renameText}
                            onChange={(e) => setRenameText(e.target.value)}
                            className="flex-1 min-w-[200px] px-2.5 py-1.5 text-sm border border-[#0B3B8C] rounded-lg"
                          />
                          <button
                            type="button"
                            disabled={savingRename}
                            onClick={() => void handleSaveRename(item)}
                            className="px-3 py-1.5 text-xs font-semibold bg-[#0B3B8C] text-white rounded-lg cursor-pointer"
                          >
                            {savingRename ? 'Menyimpan...' : 'Simpan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingId(null)}
                            className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <h3 className="text-base font-semibold text-slate-900 break-words">
                          {item.tajuk}
                        </h3>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {isCustomRef && (
                          <span className="font-mono font-semibold text-[#0B3B8C]">
                            {item.noRujukan}
                          </span>
                        )}
                        {item.fileName && (
                          <>
                            {isCustomRef && <span aria-hidden="true">·</span>}
                            <span className="font-medium text-emerald-700 truncate max-w-[300px]">
                              {item.fileName}
                            </span>
                          </>
                        )}
                        {item.tarikh && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {item.tarikh}
                            </span>
                          </>
                        )}
                      </div>

                      {item.ringkasan && (
                        <p className="text-sm text-slate-600 leading-relaxed pt-0.5">
                          {item.ringkasan}
                        </p>
                      )}
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(item.id);
                          setRenameText(item.tajuk);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-white/85 hover:bg-white border border-slate-200/80 hover:text-[#0B3B8C] rounded-lg cursor-pointer shadow-2xs"
                        title="Tukar Nama Paparan"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Tukar Nama</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                        title="Padam"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Padam</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Inline Delete Confirmation */}
                {canEdit && confirmDeleteId === item.id && (
                  <div className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-red-800">
                      Padam dokumen SPI ini secara kekal?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => void handleConfirmDelete(item.id)}
                        className="px-3 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer disabled:opacity-60"
                      >
                        {deletingId === item.id ? 'Memadam...' : 'Ya, Padam'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Uploaded Image Preview */}
                {hasImage && item.fileData && (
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
                    className="rounded-lg border border-slate-200 bg-slate-50 overflow-hidden cursor-pointer max-w-md"
                  >
                    <img
                      src={item.fileData}
                      alt={item.tajuk}
                      referrerPolicy="no-referrer"
                      className="w-full max-h-52 object-contain mx-auto bg-white"
                    />
                    <div className="px-3 py-1.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
                      <span className="truncate">
                        {item.fileName || 'Lampiran SPI'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#0B3B8C] shrink-0">
                        <Eye className="w-3.5 h-3.5" />
                        <span>Besarkan</span>
                      </span>
                    </div>
                  </div>
                )}

                {/* Card Action Buttons */}
                <div className={`flex flex-wrap items-center gap-2 pt-2.5 border-t ${theme.divider}`}>
                  <button
                    type="button"
                    disabled={itemPdfBusyId === item.id}
                    onClick={() => void handleOpenItemPdfPreview(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/90 hover:bg-white border border-slate-200/80 text-slate-800 rounded-lg cursor-pointer disabled:opacity-60 shadow-2xs"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#0B3B8C]" />
                    <span>
                      {itemPdfBusyId === item.id ? 'Menjana...' : 'Paparan PDF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={itemPdfBusyId === item.id}
                    onClick={() => void handleDownloadItemPdf(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0B3B8C] hover:bg-[#082B66] text-white rounded-lg cursor-pointer disabled:opacity-60 shadow-2xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Muat Turun PDF</span>
                  </button>

                  {item.fileData && !hasPdf && (
                    <a
                      href={item.fileData}
                      download={item.fileName || `${item.tajuk}.dat`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/90 hover:bg-white border border-slate-200/80 text-slate-700 rounded-lg shadow-2xs"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-500" />
                      <span>Fail Asal</span>
                    </a>
                  )}

                  {hasSafeUrl && (
                    <a
                      href={item.pautan}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/90 hover:bg-white border border-slate-200/80 text-[#0B3B8C] rounded-lg shadow-2xs"
                    >
                      <span>Buka Pautan</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  <a
                    href={itemGoogleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Cari di Google</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Scrollable Image Preview Modal */}
      {previewItem && previewItem.fileData && isRasterImageMime(previewItem.fileMimeType) && (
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
                  {previewItem.fileName || previewItem.kategori}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDownloadItemPdf(previewItem)}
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
              </div>
            </div>
          </div>
        </div>
      )}

      <PdfPreviewModal preview={pdfPreview} onClose={() => setPdfPreview(null)} />
    </div>
  );
}
