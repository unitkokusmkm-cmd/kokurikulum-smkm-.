import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  Eye,
  Pencil,
  Plus,
  Printer,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  DEFAULT_ORG_TEMPLATE,
  ORG_CHART_SLOTS,
  SCHOOL_ADDRESS,
  SCHOOL_FULL_NAME,
  type OrgChartSlot,
} from '../constants/kokurikulumData';
import type { OrgMember, SchoolYear } from '../types';
import { PdfPreviewModal, type PdfPreviewSource } from './PdfPreviewModal';
import { buildOrgChartPdf, pdfDocToBytes } from '../utils/pdfGenerator';

interface StrukturOrganisasiViewProps {
  year: SchoolYear;
  members: OrgMember[];
  canEdit: boolean;
  onSaveMember: (
    member: Omit<OrgMember, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
  onSeedDefault: () => Promise<void>;
}

const BAHAGIAN_LIST: OrgMember['bahagian'][] = [
  'Pentadbiran',
  'Setiausaha',
  'Penyelaras',
  'AJK',
];

const UNSET_NAME_PLACEHOLDER = 'Belum Ditetapkan';

function inferSlotKeyFromJawatan(jawatan: string): string | null {
  const j = jawatan.toLowerCase();
  if ((j.includes('pengetua') || j.includes('pengerusi')) && !j.includes('naib')) {
    return 'pengerusi';
  }
  if (j.includes('naib pengerusi 1') || j.includes('pk kokurikulum') || j.includes('penolong kanan kokurikulum')) {
    return 'naib_pengerusi_1';
  }
  if (j.includes('naib pengerusi 2') || j.includes('pk pentadbiran') || j.includes('penolong kanan pentadbiran')) {
    return 'naib_pengerusi_2';
  }
  if (j.includes('naib pengerusi 3') || j.includes('pk hem') || j.includes('hal ehwal murid')) {
    return 'naib_pengerusi_3';
  }
  if (j.includes('naib pengerusi 4') || j.includes('pk ppki') || j.includes('ppki')) {
    return 'naib_pengerusi_4';
  }
  if (j.includes('setiausaha kokurikulum')) {
    return 'setiausaha_kokurikulum';
  }
  if (j.includes('setiausaha sukan')) {
    return 'setiausaha_sukan';
  }
  if (j.includes('penyelaras') && (j.includes('kelab') || j.includes('persatuan')) && !j.includes('sukan')) {
    return 'penyelaras_kelab_persatuan';
  }
  if (j.includes('penyelaras') && j.includes('beruniform')) {
    return 'penyelaras_badan_beruniform';
  }
  if (j.includes('rumah sukan')) {
    return 'guru_rumah_sukan';
  }
  if (j.includes('penyelaras') && (j.includes('sukan') || j.includes('1m1s') || j.includes('permainan'))) {
    return 'penyelaras_sukan_1m1s';
  }
  if (j.includes('penasihat') && (j.includes('kelab') || j.includes('persatuan')) && !j.includes('sukan')) {
    return 'guru_penasihat_kelab_persatuan';
  }
  if (j.includes('penasihat') && j.includes('beruniform')) {
    return 'guru_penasihat_badan_beruniform';
  }
  if (j.includes('penasihat') && (j.includes('sukan') || j.includes('permainan'))) {
    return 'guru_penasihat_sukan_permainan';
  }
  return null;
}

async function compressPortraitImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Sila pilih fail gambar sahaja (JPG, PNG, WEBP).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Saiz gambar melebihi had 10 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Gagal membaca fail gambar.'));
      image.src = objectUrl;
    });

    const renderCompressed = (targetW: number, targetH: number, quality: number): string => {
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Pelayar tidak menyokong pemprosesan gambar.');
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);

      // Center-crop cover fit for crisp portrait framing
      const srcAspect = img.width / img.height;
      const dstAspect = targetW / targetH;
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh = img.height;

      if (srcAspect > dstAspect) {
        sw = img.height * dstAspect;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / dstAspect;
        sy = Math.max(0, (img.height - sh) * 0.25);
      }

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
      return canvas.toDataURL('image/jpeg', quality);
    };

    let dataUrl = renderCompressed(220, 180, 0.78);
    if (dataUrl.length > 56000) {
      dataUrl = renderCompressed(185, 152, 0.62);
    }
    if (dataUrl.length > 56000) {
      dataUrl = renderCompressed(155, 128, 0.5);
    }
    if (dataUrl.length > 58000) {
      throw new Error('Saiz gambar selepas mampatan masih terlalu besar.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface OrgNodeCardProps {
  slot: OrgChartSlot;
  member: OrgMember | null;
  canEdit: boolean;
  isSaving: boolean;
  isSavedRecently: boolean;
  onSaveName: (slot: OrgChartSlot, member: OrgMember | null, name: string) => Promise<void>;
  onUploadPhoto: (slot: OrgChartSlot, member: OrgMember | null, file: File, draftName: string) => Promise<void>;
  onRemovePhoto: (slot: OrgChartSlot, member: OrgMember, draftName: string) => Promise<void>;
}

function OrgNodeCard({
  slot,
  member,
  canEdit,
  isSaving,
  isSavedRecently,
  onSaveName,
  onUploadPhoto,
  onRemovePhoto,
}: OrgNodeCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rawSavedName =
    member?.nama && member.nama !== UNSET_NAME_PLACEHOLDER ? member.nama : '';
  const [draftName, setDraftName] = useState(rawSavedName);

  useEffect(() => {
    setDraftName(rawSavedName);
  }, [rawSavedName, member?.id]);

  const trimmedDraft = draftName.trim();
  const isDirty = trimmedDraft !== rawSavedName;
  const photoUrl = member?.photoUrl ?? '';

  if (slot.titleOnly) {
    if (slot.subItems && slot.subItems.length > 0) {
      return (
        <div
          className={`w-full max-w-[228px] mx-auto bg-white rounded-xl border-2 border-[#0F2958]/80 shadow-md shadow-[#0F2958]/15 overflow-hidden flex flex-col justify-between text-center print:shadow-none print:border-slate-400 ${
            canEdit ? 'min-h-[306px]' : 'min-h-[264px]'
          }`}
        >
          <div className="w-full bg-gradient-to-r from-[#0B224B] via-[#0F2958] to-[#163B7A] border-b-2 border-[#4ADE80] px-2.5 py-2 min-h-[40px] flex items-center justify-center print:bg-none print:bg-slate-100">
            <p className="text-[11px] font-bold uppercase tracking-wide text-white leading-tight print:text-slate-900">
              {slot.jawatan}
            </p>
          </div>
          <ul className="w-full flex-1 flex flex-col justify-center divide-y divide-emerald-100 text-left px-3.5 py-2">
            {slot.subItems.map((item) => (
              <li
                key={item.label}
                className="flex items-center gap-2.5 py-2.5 text-xs font-semibold text-slate-800 tracking-tight"
              >
                {item.dotClass && (
                  <span
                    className={`w-3 h-3 rounded-xs shrink-0 border border-black/15 ${item.dotClass}`}
                    aria-hidden="true"
                  />
                )}
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    return (
      <div className="w-full max-w-[228px] mx-auto bg-white rounded-xl border-2 border-[#0F2958]/80 shadow-md shadow-[#0F2958]/15 overflow-hidden flex flex-col text-center min-h-[70px] print:shadow-none print:border-slate-400">
        <div className="h-2 w-full bg-gradient-to-r from-[#10B981] via-[#4ADE80] to-[#10B981]" />
        <div className="flex-1 px-3 py-3.5 flex items-center justify-center">
          <p className="text-[11px] font-bold uppercase tracking-tight text-[#0F2958] leading-snug">
            {slot.jawatan}
          </p>
        </div>
      </div>
    );
  }

  const handleSaveClick = async () => {
    if (!canEdit || isSaving) return;
    await onSaveName(slot, member, trimmedDraft);
  };

  return (
    <div
      className={`w-full max-w-[228px] mx-auto bg-white rounded-xl border-2 transition-all overflow-hidden shadow-md shadow-[#0F2958]/15 flex flex-col items-center text-center print:shadow-none ${
        isDirty
          ? 'border-[#10B981] ring-2 ring-[#86EFAC]'
          : 'border-[#0F2958]/80 print:border-slate-400'
      }`}
    >
      {/* Jawatan Label */}
      <div className="w-full bg-gradient-to-r from-[#0B224B] via-[#0F2958] to-[#163B7A] border-b-2 border-[#4ADE80] px-2.5 py-2 mb-2.5 min-h-[40px] flex items-center justify-center print:bg-none print:bg-slate-100">
        <p className="text-[11px] font-bold uppercase tracking-wide text-white leading-tight print:text-slate-900">
          {slot.jawatan}
        </p>
      </div>

      {/* Enlarged Edge-to-Edge Individual Photo Space */}
      <div className="relative group mb-2 w-full px-2.5">
        <div
          onClick={() => {
            if (canEdit && !isSaving) fileInputRef.current?.click();
          }}
          role={canEdit ? 'button' : undefined}
          tabIndex={canEdit ? 0 : undefined}
          onKeyDown={(e) => {
            if (canEdit && !isSaving && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          title={canEdit ? 'Klik untuk muat naik gambar individu' : undefined}
          className={`w-full h-40 rounded-lg border-2 border-[#34D399]/75 bg-emerald-50/40 overflow-hidden flex flex-col items-center justify-center relative shadow-xs ${
            canEdit && !isSaving
              ? 'cursor-pointer hover:border-[#0F2958] hover:bg-emerald-50/80 transition-colors'
              : ''
          }`}
        >
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={rawSavedName || slot.jawatan}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <div className="flex flex-col items-center justify-center px-2 text-slate-400">
              <User className="w-12 h-12 text-emerald-700/25" />
              {canEdit && (
                <span className="text-[11px] font-medium text-slate-500 mt-1 leading-none">
                  Ruangan Gambar
                </span>
              )}
            </div>
          )}

          {canEdit && (
            <div className="no-print absolute inset-0 bg-[#0F2958]/70 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white">
              <Camera className="w-5 h-5" />
              <span className="text-[11px] font-semibold mt-1">
                {photoUrl ? 'Tukar Gambar' : 'Muat Naik Gambar'}
              </span>
            </div>
          )}
        </div>

        {canEdit && photoUrl && member && (
          <button
            type="button"
            disabled={isSaving}
            onClick={(e) => {
              e.stopPropagation();
              void onRemovePhoto(slot, member, trimmedDraft);
            }}
            title="Padam gambar individu"
            className="no-print absolute top-1.5 right-4 w-6 h-6 rounded-full bg-white/95 border border-slate-300 text-slate-600 hover:text-red-600 hover:border-red-300 flex items-center justify-center shadow-sm cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {canEdit && (
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) {
                void onUploadPhoto(slot, member, file, trimmedDraft);
              }
            }}
          />
        )}
      </div>

      {/* Upload button (always easy to see for owner on touch/desktop & hidden in print) */}
      {canEdit && (
        <div className="no-print w-full px-2.5 mb-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => fileInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold text-[#0F2958] bg-emerald-50 hover:bg-emerald-100 rounded-md border border-[#34D399]/75 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Camera className="w-3 h-3" />
            <span>{photoUrl ? 'Tukar Gambar' : 'Muat Naik Gambar'}</span>
          </button>
        </div>
      )}

      {/* Individual Name Space */}
      <div className="w-full px-2.5 pb-2.5">
        {canEdit ? (
          <div className="space-y-1.5">
            <textarea
              rows={2}
              maxLength={160}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSaveClick();
                }
              }}
              onBlur={() => {
                if (isDirty && !isSaving) {
                  void handleSaveClick();
                }
              }}
              placeholder="Taip nama individu..."
              aria-label={`Nama individu untuk ${slot.jawatan}`}
              className="w-full px-2 py-1 text-xs font-medium text-slate-900 text-center bg-slate-50/80 border border-slate-200 rounded focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0F2958] focus:border-[#0F2958] resize-none leading-snug"
            />
            {(isDirty || isSaving || isSavedRecently) && (
              <div className="no-print flex items-center justify-center">
                {isDirty ? (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void handleSaveClick()}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#0F2958] text-white text-[10px] font-medium rounded hover:bg-[#163B7A] disabled:opacity-60 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    <span>{isSaving ? 'Menyimpan...' : 'Simpan Nama'}</span>
                  </button>
                ) : isSavedRecently ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                    <Check className="w-3 h-3" />
                    <span>Disimpan</span>
                  </span>
                ) : null}
              </div>
            )}
          </div>
        ) : (
          <div className="min-h-[34px] flex items-center justify-center px-1">
            {rawSavedName ? (
              <p className="text-xs font-semibold text-slate-900 leading-snug break-words">
                {rawSavedName}
              </p>
            ) : (
              <p className="text-[11px] italic text-slate-400">Belum diisi</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function StrukturOrganisasiView({
  year,
  members,
  canEdit,
  onSaveMember,
  onDeleteMember,
  onSeedDefault,
}: StrukturOrganisasiViewProps) {
  const [editingExtra, setEditingExtra] = useState<OrgMember | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [nama, setNama] = useState('');
  const [jawatan, setJawatan] = useState('');
  const [bahagian, setBahagian] = useState<OrgMember['bahagian']>('AJK');
  const [order, setOrder] = useState(15);
  const [extraPhotoUrl, setExtraPhotoUrl] = useState('');
  const [savingExtra, setSavingExtra] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [savingSlots, setSavingSlots] = useState<Record<string, boolean>>({});
  const [savedSlots, setSavedSlots] = useState<Record<string, boolean>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<PdfPreviewSource | null>(null);

  const yearMembers = useMemo(
    () => [...members].filter((m) => m.year === year).sort((a, b) => a.order - b.order),
    [members, year]
  );

  // Map members onto the 14 canonical PDF chart slots + keep extras separately
  const { slotMemberMap, extraMembers } = useMemo(() => {
    const map: Record<string, OrgMember | null> = {};
    for (const s of ORG_CHART_SLOTS) {
      map[s.slotKey] = null;
    }

    const usedIds = new Set<string>();

    // Pass 1: exact slotKey match
    for (const m of yearMembers) {
      if (m.slotKey && m.slotKey in map && !map[m.slotKey]) {
        map[m.slotKey] = m;
        usedIds.add(m.id);
      }
    }

    // Pass 2: fallback inference from jawatan for legacy records without slotKey
    for (const m of yearMembers) {
      if (usedIds.has(m.id)) continue;
      const inferred = inferSlotKeyFromJawatan(m.jawatan);
      if (inferred && inferred in map && !map[inferred]) {
        map[inferred] = m;
        usedIds.add(m.id);
      }
    }

    const extras = yearMembers.filter((m) => !usedIds.has(m.id));
    return { slotMemberMap: map, extraMembers: extras };
  }, [yearMembers]);

  const markSaved = (slotKey: string) => {
    setSavedSlots((prev) => ({ ...prev, [slotKey]: true }));
    window.setTimeout(() => {
      setSavedSlots((prev) => ({ ...prev, [slotKey]: false }));
    }, 2000);
  };

  const handleSaveSlotName = async (
    slot: OrgChartSlot,
    existing: OrgMember | null,
    name: string
  ) => {
    if (!canEdit) return;
    setErrorMsg(null);
    const cleanName = name.trim();

    // If clearing name on an existing record that has no photo, keep placeholder or leave existing
    const finalName = cleanName || UNSET_NAME_PLACEHOLDER;
    if (!existing && !cleanName) return;

    setSavingSlots((prev) => ({ ...prev, [slot.slotKey]: true }));
    try {
      await onSaveMember(
        {
          id: existing?.id ?? '',
          year,
          nama: finalName,
          jawatan: slot.jawatan,
          bahagian: slot.bahagian,
          order: slot.order,
          slotKey: slot.slotKey,
          photoUrl: existing?.photoUrl ?? '',
        },
        !existing
      );
      markSaved(slot.slotKey);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan nama jawatan.'
      );
    } finally {
      setSavingSlots((prev) => ({ ...prev, [slot.slotKey]: false }));
    }
  };

  const handleUploadSlotPhoto = async (
    slot: OrgChartSlot,
    existing: OrgMember | null,
    file: File,
    draftName: string
  ) => {
    if (!canEdit) return;
    setErrorMsg(null);
    setSavingSlots((prev) => ({ ...prev, [slot.slotKey]: true }));
    try {
      const compressed = await compressPortraitImage(file);
      const effectiveName =
        draftName.trim() ||
        (existing?.nama && existing.nama !== UNSET_NAME_PLACEHOLDER
          ? existing.nama
          : UNSET_NAME_PLACEHOLDER);

      await onSaveMember(
        {
          id: existing?.id ?? '',
          year,
          nama: effectiveName,
          jawatan: slot.jawatan,
          bahagian: slot.bahagian,
          order: slot.order,
          slotKey: slot.slotKey,
          photoUrl: compressed,
        },
        !existing
      );
      markSaved(slot.slotKey);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat naik gambar individu.'
      );
    } finally {
      setSavingSlots((prev) => ({ ...prev, [slot.slotKey]: false }));
    }
  };

  const handleRemoveSlotPhoto = async (
    slot: OrgChartSlot,
    existing: OrgMember,
    draftName: string
  ) => {
    if (!canEdit) return;
    setErrorMsg(null);
    setSavingSlots((prev) => ({ ...prev, [slot.slotKey]: true }));
    try {
      const effectiveName =
        draftName.trim() || existing.nama || UNSET_NAME_PLACEHOLDER;
      await onSaveMember(
        {
          id: existing.id,
          year,
          nama: effectiveName,
          jawatan: slot.jawatan,
          bahagian: slot.bahagian,
          order: slot.order,
          slotKey: slot.slotKey,
          photoUrl: '',
        },
        false
      );
      markSaved(slot.slotKey);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memadam gambar individu.'
      );
    } finally {
      setSavingSlots((prev) => ({ ...prev, [slot.slotKey]: false }));
    }
  };

  const openNewExtra = () => {
    setEditingExtra(null);
    setNama('');
    setJawatan('');
    setBahagian('AJK');
    setOrder(yearMembers.length + 15);
    setExtraPhotoUrl('');
    setIsFormOpen(true);
  };

  const openEditExtra = (m: OrgMember) => {
    setEditingExtra(m);
    setNama(m.nama === UNSET_NAME_PLACEHOLDER ? '' : m.nama);
    setJawatan(m.jawatan);
    setBahagian(m.bahagian);
    setOrder(m.order);
    setExtraPhotoUrl(m.photoUrl ?? '');
    setIsFormOpen(true);
  };

  const handleExtraSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !nama.trim() || !jawatan.trim()) return;
    setSavingExtra(true);
    setErrorMsg(null);
    try {
      await onSaveMember(
        {
          id: editingExtra?.id ?? '',
          year,
          nama: nama.trim(),
          jawatan: jawatan.trim(),
          bahagian,
          order: Number(order) || 15,
          slotKey: editingExtra?.slotKey ?? '',
          photoUrl: extraPhotoUrl,
        },
        !editingExtra
      );
      setIsFormOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan jawatan tambahan.');
    } finally {
      setSavingExtra(false);
    }
  };

  const handleSeed = async () => {
    if (!canEdit) return;
    setSeeding(true);
    setErrorMsg(null);
    try {
      await onSeedDefault();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuatkan templat rasmi.');
    } finally {
      setSeeding(false);
    }
  };

  const handleOpenPdf = async () => {
    setPdfBusy(true);
    try {
      const doc = await buildOrgChartPdf(
        year,
        ORG_CHART_SLOTS,
        slotMemberMap,
        extraMembers
      );
      setPdfPreview({
        title: `Carta Organisasi Unit Kokurikulum ${year}`,
        subtitle: SCHOOL_FULL_NAME,
        fileName: `carta_organisasi_kokurikulum_smk_mergong_${year}.pdf`,
        source: pdfDocToBytes(doc),
      });
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    setPdfBusy(true);
    try {
      const doc = await buildOrgChartPdf(
        year,
        ORG_CHART_SLOTS,
        slotMemberMap,
        extraMembers
      );
      doc.save(`carta_organisasi_kokurikulum_smk_mergong_${year}.pdf`);
    } finally {
      setPdfBusy(false);
    }
  };

  const getSlot = (key: string): OrgChartSlot =>
    ORG_CHART_SLOTS.find((s) => s.slotKey === key)!;

  const renderNode = (slotKey: string) => {
    const slot = getSlot(slotKey);
    return (
      <OrgNodeCard
        key={`${year}_${slotKey}`}
        slot={slot}
        member={slotMemberMap[slotKey] ?? null}
        canEdit={canEdit}
        isSaving={Boolean(savingSlots[slotKey])}
        isSavedRecently={Boolean(savedSlots[slotKey])}
        onSaveName={handleSaveSlotName}
        onUploadPhoto={handleUploadSlotPhoto}
        onRemovePhoto={handleRemoveSlotPhoto}
      />
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5 no-print">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Carta Organisasi Unit Kokurikulum {year}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {SCHOOL_FULL_NAME} · {SCHOOL_ADDRESS}
          </p>
          {canEdit && (
            <p className="text-xs text-[#0B3B8C] mt-1.5 font-medium">
              Klik pada kotak foto untuk muat naik gambar dan taip nama individu terus di dalam setiap kotak jawatan.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canEdit && yearMembers.length === 0 && (
            <button
              type="button"
              onClick={() => void handleSeed()}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 bg-white text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#0B3B8C]" />
              <span>
                {seeding
                  ? 'Menyediakan...'
                  : `Muat ${DEFAULT_ORG_TEMPLATE.length} Jawatan Rasmi`}
              </span>
            </button>
          )}
          <button
            type="button"
            disabled={pdfBusy}
            onClick={() => void handleOpenPdf()}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-300 bg-white text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Eye className="w-4 h-4 text-[#0B3B8C]" />
            <span>Paparan PDF</span>
          </button>
          <button
            type="button"
            disabled={pdfBusy}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#0B3B8C] text-white text-sm font-medium rounded-lg hover:bg-[#082B66] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{pdfBusy ? 'Menjana...' : 'Muat Turun PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-300 bg-white text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Carta</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={openNewExtra}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B3B8C] text-white text-sm font-medium rounded-lg hover:bg-[#082B66] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Jawatan Lain</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3 flex items-center justify-between gap-3 no-print">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-500 hover:text-red-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Optional Add/Edit Extra Position Form */}
      {canEdit && isFormOpen && (
        <form
          onSubmit={handleExtraSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 no-print"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">
              {editingExtra
                ? 'Kemaskini Jawatan Tambahan'
                : `Tambah Jawatan Tambahan (${year})`}
            </h3>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Tutup
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-start">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Individu / Guru
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Nama penuh individu"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B8C]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jawatan
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={jawatan}
                onChange={(e) => setJawatan(e.target.value)}
                placeholder="Cth: Penyelaras PPKI"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B8C]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Bahagian
                </label>
                <select
                  value={bahagian}
                  onChange={(e) =>
                    setBahagian(e.target.value as OrgMember['bahagian'])
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0B3B8C]"
                >
                  {BAHAGIAN_LIST.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Susunan
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={order}
                  onChange={(e) => setOrder(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B3B8C]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <div className="w-14 h-16 rounded-md border border-slate-300 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
              {extraPhotoUrl ? (
                <img
                  src={extraPhotoUrl}
                  alt="Pratonton"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-6 h-6 text-slate-300" />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg border border-slate-200 cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                <span>{extraPhotoUrl ? 'Tukar Gambar' : 'Muat Naik Gambar'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      const compressed = await compressPortraitImage(file);
                      setExtraPhotoUrl(compressed);
                    } catch (err) {
                      setErrorMsg(
                        err instanceof Error
                          ? err.message
                          : 'Gagal memproses gambar.'
                      );
                    }
                  }}
                />
              </label>
              {extraPhotoUrl && (
                <button
                  type="button"
                  onClick={() => setExtraPhotoUrl('')}
                  className="px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                >
                  Padam Gambar
                </button>
              )}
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
              disabled={savingExtra}
              className="px-4 py-2 bg-[#0B3B8C] text-white text-sm font-medium rounded-lg hover:bg-[#082B66] disabled:opacity-60 cursor-pointer"
            >
              {savingExtra ? 'Menyimpan...' : 'Simpan Jawatan'}
            </button>
          </div>
        </form>
      )}

      {/* Official Hierarchical Organizational Chart (Navy Blue & Light Green Theme) */}
      <div className="print-area relative overflow-hidden rounded-2xl border-2 border-[#0F2958] bg-gradient-to-br from-[#ECFDF5] via-[#D1FAE5] to-[#A7F3D0] shadow-xl shadow-[#0F2958]/15 ring-1 ring-inset ring-white/80 print:bg-none print:bg-white print:border-slate-300 print:shadow-none print:ring-0">
        {/* Soft Navy & Light Green Decorative Aura (Screen Only) */}
        <div
          aria-hidden="true"
          className="no-print pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(15,41,88,0.10),transparent_60%)]"
        />

        {/* Navy Blue Executive Title Banner */}
        <div className="relative z-10 bg-gradient-to-r from-[#0B224B] via-[#0F2958] to-[#163B7A] border-b-2 border-[#4ADE80] px-6 py-5 text-center print:bg-none print:bg-white print:border-slate-300">
          <h3 className="text-lg md:text-xl font-bold uppercase tracking-wider text-white print:text-slate-900">
            CARTA ORGANISASI UNIT KOKURIKULUM SEKOLAH
          </h3>
          <p className="text-xs md:text-sm font-semibold tracking-wide text-[#86EFAC] mt-1 print:text-slate-700">
            {SCHOOL_FULL_NAME} · TAHUN {year}
          </p>
          <div className="mt-3 mx-auto w-56 h-0.5 bg-gradient-to-r from-transparent via-[#4ADE80] to-transparent print:bg-slate-300" />
        </div>

        <div className="relative z-10 p-6 md:p-8">
          <div className="overflow-x-auto pb-2">
            <div className="min-w-[880px] max-w-[1100px] mx-auto">
              {/* ARAS 1: PENGERUSI (PENGETUA) */}
              <div className="flex justify-center">
                <div className="w-[240px]">{renderNode('pengerusi')}</div>
              </div>

              {/* Connector: Aras 1 -> 4 Columns of Aras 2 (centers at 12.5%, 37.5%, 62.5%, 87.5%) */}
              <div className="relative h-12 w-full">
                {/* Top center vertical stem */}
                <div className="absolute left-1/2 -translate-x-1/2 top-0 h-6 w-0.5 bg-[#0F2958] print:bg-slate-700" />
                {/* Horizontal bus spanning col 1 center to col 4 center */}
                <div className="absolute top-6 left-[12.5%] w-[75%] h-0.5 bg-[#0F2958] print:bg-slate-700" />
                {/* 4 downward drops with arrowheads */}
                {[
                  'left-[12.5%]',
                  'left-[37.5%]',
                  'left-[62.5%]',
                  'left-[87.5%]',
                ].map((posClass) => (
                  <div
                    key={posClass}
                    className={`absolute top-6 h-6 -translate-x-1/2 flex flex-col items-center ${posClass}`}
                  >
                    <div className="w-0.5 flex-1 bg-[#0F2958] print:bg-slate-700" />
                    <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[6px] border-t-[#0F2958] print:border-t-slate-700" />
                  </div>
                ))}
              </div>

              {/* ARAS 2: 4 NAIB PENGERUSI */}
              <div className="grid grid-cols-4 gap-4 items-start">
                <div>{renderNode('naib_pengerusi_1')}</div>
                <div>{renderNode('naib_pengerusi_2')}</div>
                <div>{renderNode('naib_pengerusi_3')}</div>
                <div>{renderNode('naib_pengerusi_4')}</div>
              </div>

              {/* Connector: Directly from NAIB PENGERUSI 1 (12.5%) down to SETIAUSAHA KOKURIKULUM (25%) & SETIAUSAHA SUKAN (75%) */}
              <div className="relative h-14 w-full">
                {/* Vertical drop from center of Naib Pengerusi 1 */}
                <div className="absolute top-0 left-[12.5%] h-7 w-0.5 bg-[#0F2958] -translate-x-1/2 print:bg-slate-700" />
                {/* Horizontal bar from 12.5% across to 75% */}
                <div className="absolute top-7 left-[12.5%] w-[62.5%] h-0.5 bg-[#0F2958] print:bg-slate-700" />
                {/* Arrow down to Setiausaha Kokurikulum (25%) */}
                <div className="absolute top-7 left-[25%] h-7 -translate-x-1/2 flex flex-col items-center">
                  <div className="w-0.5 flex-1 bg-[#0F2958] print:bg-slate-700" />
                  <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[6px] border-t-[#0F2958] print:border-t-slate-700" />
                </div>
                {/* Arrow down to Setiausaha Sukan (75%) */}
                <div className="absolute top-7 left-[75%] h-7 -translate-x-1/2 flex flex-col items-center">
                  <div className="w-0.5 flex-1 bg-[#0F2958] print:bg-slate-700" />
                  <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[6px] border-t-[#0F2958] print:border-t-slate-700" />
                </div>
              </div>

              {/* ARAS 3: 2 SETIAUSAHA */}
              <div className="grid grid-cols-2 gap-4 items-start">
                <div className="flex justify-center">
                  <div className="w-[230px]">{renderNode('setiausaha_kokurikulum')}</div>
                </div>
                <div className="flex justify-center">
                  <div className="w-[230px]">{renderNode('setiausaha_sukan')}</div>
                </div>
              </div>

              {/* Connector: Aras 3 -> Aras 4 (Left splits 25% -> 12.5% & 37.5%; Right splits 75% -> 62.5% & 87.5%) */}
              <div className="grid grid-cols-2 gap-4">
                {/* Left Branch Split */}
                <div className="relative h-12 w-full">
                  <div className="absolute left-1/2 -translate-x-1/2 top-0 h-6 w-0.5 bg-[#0F2958] print:bg-slate-700" />
                  <div className="absolute top-6 left-[25%] w-[50%] h-0.5 bg-[#0F2958] print:bg-slate-700" />
                  {['left-[25%]', 'left-[75%]'].map((posClass) => (
                    <div
                      key={posClass}
                      className={`absolute top-6 h-6 -translate-x-1/2 flex flex-col items-center ${posClass}`}
                    >
                      <div className="w-0.5 flex-1 bg-[#0F2958] print:bg-slate-700" />
                      <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[6px] border-t-[#0F2958] print:border-t-slate-700" />
                    </div>
                  ))}
                </div>

                {/* Right Branch Split */}
                <div className="relative h-12 w-full">
                  <div className="absolute left-1/2 -translate-x-1/2 top-0 h-6 w-0.5 bg-[#0F2958] print:bg-slate-700" />
                  <div className="absolute top-6 left-[25%] w-[50%] h-0.5 bg-[#0F2958] print:bg-slate-700" />
                  {['left-[25%]', 'left-[75%]'].map((posClass) => (
                    <div
                      key={posClass}
                      className={`absolute top-6 h-6 -translate-x-1/2 flex flex-col items-center ${posClass}`}
                    >
                      <div className="w-0.5 flex-1 bg-[#0F2958] print:bg-slate-700" />
                      <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[6px] border-t-[#0F2958] print:border-t-slate-700" />
                    </div>
                  ))}
                </div>
              </div>

              {/* ARAS 4 & ARAS 5: 4 Columns with individual downward arrows where specified */}
              <div className="grid grid-cols-4 gap-4 items-start">
                {/* Col 1: Penyelaras Kelab/Persatuan -> Guru Penasihat Kelab/Persatuan */}
                <div className="flex flex-col items-center">
                  {renderNode('penyelaras_kelab_persatuan')}
                  <div className="h-9 flex flex-col items-center">
                    <div className="w-0.5 flex-1 bg-[#0F2958] print:bg-slate-700" />
                    <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[6px] border-t-[#0F2958] print:border-t-slate-700" />
                  </div>
                  {renderNode('guru_penasihat_kelab_persatuan')}
                </div>

                {/* Col 2: Penyelaras Badan Beruniform -> Guru Penasihat Pasukan Badan Beruniform */}
                <div className="flex flex-col items-center">
                  {renderNode('penyelaras_badan_beruniform')}
                  <div className="h-9 flex flex-col items-center">
                    <div className="w-0.5 flex-1 bg-[#0F2958] print:bg-slate-700" />
                    <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[6px] border-t-[#0F2958] print:border-t-slate-700" />
                  </div>
                  {renderNode('guru_penasihat_badan_beruniform')}
                </div>

                {/* Col 3: Guru Rumah Sukan (terminal node as in PDF) */}
                <div className="flex flex-col items-center">
                  {renderNode('guru_rumah_sukan')}
                </div>

                {/* Col 4: Penyelaras Kelab Sukan & Permainan/ 1M1S -> Guru Penasihat Kelab Sukan & Permainan */}
                <div className="flex flex-col items-center">
                  {renderNode('penyelaras_sukan_1m1s')}
                  <div className="h-9 flex flex-col items-center">
                    <div className="w-0.5 flex-1 bg-[#0F2958] print:bg-slate-700" />
                    <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[6px] border-t-[#0F2958] print:border-t-slate-700" />
                  </div>
                  {renderNode('guru_penasihat_sukan_permainan')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Extra Custom Positions Added Manually */}
      {extraMembers.length > 0 && (
        <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-baseline justify-between border-b border-slate-200 pb-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Jawatankuasa Tambahan Tahun {year}
            </h3>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {extraMembers.length} jawatan
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {extraMembers.map((m) => (
              <div
                key={m.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-12 h-14 rounded-md border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                    {m.photoUrl ? (
                      <img
                        src={m.photoUrl}
                        alt={m.nama}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-5 h-5 text-slate-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0B3B8C] break-words">
                      {m.jawatan}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 mt-1 break-words">
                      {m.nama}
                    </p>
                    <p className="text-xs text-slate-400 font-mono tabular-nums mt-1">
                      {m.bahagian} · #{m.order}
                    </p>
                  </div>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1 shrink-0 no-print">
                    <button
                      type="button"
                      onClick={() => openEditExtra(m)}
                      title="Sunting"
                      className="p-1.5 text-slate-400 hover:text-slate-800 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteMember(m.id)}
                      title="Padam"
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <PdfPreviewModal preview={pdfPreview} onClose={() => setPdfPreview(null)} />
    </div>
  );
}
