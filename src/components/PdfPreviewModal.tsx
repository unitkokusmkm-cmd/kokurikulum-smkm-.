import { useEffect, useMemo, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  Download,
  FileText,
  Loader2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfPreviewSource {
  title: string;
  subtitle?: string;
  fileName: string;
  source: string | Uint8Array;
}

interface PdfPreviewModalProps {
  preview: PdfPreviewSource | null;
  onClose: () => void;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function PdfPreviewModal({ preview, onClose }: PdfPreviewModalProps) {
  const [zoom, setZoom] = useState(1.2);
  const [pageImages, setPageImages] = useState<string[]>([]);
  const [pageCount, setPageCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  const pdfBytes = useMemo(() => {
    if (!preview) return null;
    try {
      if (typeof preview.source === 'string') {
        return dataUrlToUint8Array(preview.source);
      }
      return new Uint8Array(preview.source);
    } catch {
      return null;
    }
  }, [preview]);

  const blobUrl = useMemo(() => {
    if (!pdfBytes) return null;
    const copy = new Uint8Array(pdfBytes);
    const blob = new Blob([copy.buffer], { type: 'application/pdf' });
    return URL.createObjectURL(blob);
  }, [pdfBytes]);

  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  useEffect(() => {
    if (!preview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [preview, onClose]);

  useEffect(() => {
    if (!preview || !pdfBytes) {
      setPageImages([]);
      setPageCount(0);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setRenderError(null);

    const renderPdf = async () => {
      try {
        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(pdfBytes),
        });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;

        setPageCount(pdfDoc.numPages);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rendered: string[] = [];

        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
          if (cancelled) return;
          const page = await pdfDoc.getPage(pageNum);
          const viewport = page.getViewport({ scale: zoom * dpr });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Kanvas pelayar tidak tersedia.');

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          await page.render({
            canvas,
            canvasContext: ctx,
            viewport,
          }).promise;

          rendered.push(canvas.toDataURL('image/png'));
        }

        if (!cancelled) {
          setPageImages(rendered);
        }
      } catch (err) {
        if (!cancelled) {
          setRenderError(
            err instanceof Error
              ? err.message
              : 'Gagal memaparkan dokumen PDF ini di pelayar.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void renderPdf();
    return () => {
      cancelled = true;
    };
  }, [preview, pdfBytes, zoom]);

  if (!preview) return null;

  const safeDownloadName = preview.fileName.toLowerCase().endsWith('.pdf')
    ? preview.fileName
    : `${preview.fileName}.pdf`;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex items-start sm:items-center justify-center no-print"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-5xl w-full max-h-[92dvh] my-auto flex flex-col overflow-hidden shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#082B66]/10 text-[#0B3B8C] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-slate-900 truncate">
                {preview.title}
              </h4>
              <p className="text-xs text-slate-500 truncate">
                {preview.subtitle ? `${preview.subtitle} · ` : ''}
                {pageCount > 0 ? `${pageCount} halaman PDF` : 'Paparan PDF'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Zoom Controls */}
            <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.2).toFixed(2))))}
                className="p-1.5 text-slate-700 hover:bg-white rounded cursor-pointer"
                title="Kecilkan paparan"
                aria-label="Kecilkan paparan"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono tabular-nums text-slate-700 px-1.5">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
                className="p-1.5 text-slate-700 hover:bg-white rounded cursor-pointer"
                title="Besarkan paparan"
                aria-label="Besarkan paparan"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {blobUrl && (
              <a
                href={blobUrl}
                download={safeDownloadName}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0B3B8C] text-white rounded-lg hover:bg-[#082B66] transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Muat Turun PDF</span>
              </a>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              aria-label="Tutup paparan PDF"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Multi-Page PDF Body */}
        <div className="p-4 sm:p-6 overflow-y-auto overflow-x-auto flex-1 min-h-0 bg-slate-200/80 overscroll-contain">
          {loading ? (
            <div className="min-h-[320px] flex flex-col items-center justify-center gap-2 text-slate-600">
              <Loader2 className="w-6 h-6 animate-spin text-[#0B3B8C]" />
              <p className="text-xs font-medium">Menyediakan paparan PDF...</p>
            </div>
          ) : renderError ? (
            <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-xl p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900">
                Pratonton terbenam tidak dapat dipaparkan
              </p>
              <p className="text-xs text-slate-500">{renderError}</p>
              {blobUrl && (
                <a
                  href={blobUrl}
                  download={safeDownloadName}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B3B8C] text-white rounded-lg hover:bg-[#082B66]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Muat Turun PDF</span>
                </a>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4">
              {pageImages.map((src, idx) => (
                <div
                  key={idx}
                  className="bg-white shadow-md border border-slate-300 rounded-md overflow-hidden max-w-full"
                >
                  <img
                    src={src}
                    alt={`${preview.title} - Halaman ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="block max-w-full h-auto"
                  />
                  <div className="px-3 py-1 bg-slate-50 border-t border-slate-200 text-[11px] font-mono tabular-nums text-slate-500 text-right">
                    Halaman {idx + 1} / {pageImages.length}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
