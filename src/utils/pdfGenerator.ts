import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ATTENDANCE_SESSIONS,
  SCHOOL_ADDRESS,
  SCHOOL_FULL_NAME,
  SCHOOL_PHONE,
  getCategoryLabel,
  type OrgChartSlot,
} from '../constants/kokurikulumData';
import type {
  Achievement,
  Circular,
  KokurikulumUnit,
  OrgMember,
  PajskMaterial,
  SchoolYear,
  UnitCommittee,
  UnitConstitution,
  UnitMeeting,
  UnitOpr,
  UnitPlan,
  UnitStudent,
} from '../types';

const CREST_PATH = '/assets/aistudio/LENCANA_SEKOLAH_SMKM_fb759fbf.jpeg';

let cachedCrestDataUrl: string | null | undefined;

export function sanitizePdfText(raw: string | number | undefined | null): string {
  const str = String(raw ?? '');
  return str
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00B7/g, ' | ')
    .replace(/\u2022/g, '*')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, '');
}

async function loadImageToJpeg(
  src: string,
  maxDim = 1200
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || 300) * scale));
        const h = Math.max(1, Math.round((img.height || 300) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.88),
          width: w,
          height: h,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function getCrestDataUrl(): Promise<string | null> {
  if (cachedCrestDataUrl !== undefined) return cachedCrestDataUrl;
  const loaded = await loadImageToJpeg(CREST_PATH, 320);
  cachedCrestDataUrl = loaded?.dataUrl ?? null;
  return cachedCrestDataUrl;
}

function addOfficialHeader(
  doc: jsPDF,
  crestDataUrl: string | null,
  heading: string,
  subheading: string,
  rightBadge?: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  // Tri-color top bar (Crimson, Gold, Navy)
  const segW = (pageWidth - margin * 2) / 3;
  doc.setFillColor(200, 16, 46);
  doc.rect(margin, 10, segW, 1.4, 'F');
  doc.setFillColor(245, 196, 0);
  doc.rect(margin + segW, 10, segW, 1.4, 'F');
  doc.setFillColor(11, 59, 140);
  doc.rect(margin + segW * 2, 10, segW, 1.4, 'F');

  let textX = margin;
  if (crestDataUrl) {
    try {
      doc.addImage(crestDataUrl, 'JPEG', margin, 14, 15, 15);
      textX = margin + 19;
    } catch {
      textX = margin;
    }
  }

  doc.setTextColor(8, 43, 102);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(sanitizePdfText(heading), textX, 19);

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    sanitizePdfText(`${SCHOOL_FULL_NAME} | ${SCHOOL_ADDRESS} | Tel: ${SCHOOL_PHONE}`),
    textX,
    24
  );

  doc.setTextColor(200, 16, 46);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(sanitizePdfText(subheading), textX, 28.5);

  if (rightBadge) {
    const cleanBadge = sanitizePdfText(rightBadge);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    const badgeW = Math.max(24, doc.getTextWidth(cleanBadge) + 8);
    doc.setDrawColor(11, 59, 140);
    doc.setFillColor(239, 246, 255);
    doc.roundedRect(pageWidth - margin - badgeW, 15, badgeW, 8, 1.5, 1.5, 'FD');
    doc.setTextColor(8, 43, 102);
    doc.text(cleanBadge, pageWidth - margin - badgeW / 2, 20.2, {
      align: 'center',
    });
  }

  doc.setDrawColor(8, 43, 102);
  doc.setLineWidth(0.5);
  doc.line(margin, 32, pageWidth - margin, 32);

  return 37;
}

function addPageFooters(doc: jsPDF, footerNote: string) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(sanitizePdfText(footerNote), margin, pageHeight - 7.5);
    doc.text(
      `Halaman ${i} / ${totalPages}`,
      pageWidth - margin,
      pageHeight - 7.5,
      { align: 'right' }
    );
  }
}

export function pdfDocToBytes(doc: jsPDF): Uint8Array {
  return new Uint8Array(doc.output('arraybuffer'));
}

export function safeFileSlug(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'dokumen'
  );
}

// 1. ONE PAGE REPORT (OPR)
export async function buildOprPdf(
  unit: KokurikulumUnit,
  year: SchoolYear,
  opr: UnitOpr
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const crest = await getCrestDataUrl();
  const margin = 14;
  const pageWidth = doc.internal.pageSize.getWidth();

  let y = addOfficialHeader(
    doc,
    crest,
    'ONE PAGE REPORT (OPR) | UNIT KOKURIKULUM',
    `${getCategoryLabel(unit.category)} | ${unit.name} | Tahun ${year}`,
    opr.bilangan || 'OPR'
  );

  const totalHadir =
    (Number(opr.kehadiranLelaki) || 0) + (Number(opr.kehadiranPerempuan) || 0);
  const peratus =
    opr.jumlahAhli > 0
      ? Math.min(100, Math.round((totalHadir / opr.jumlahAhli) * 100))
      : 0;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [30, 41, 59] },
    body: [
      [
        { content: 'Nama Program', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 34 } },
        { content: sanitizePdfText(opr.tajuk || '-'), colSpan: 3, styles: { fontStyle: 'bold' } },
      ],
      [
        { content: 'Tarikh', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
        { content: sanitizePdfText(opr.tarikh || '-'), styles: { cellWidth: 45 } },
        { content: 'Masa', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 26 } },
        { content: sanitizePdfText(opr.masa || '-') },
      ],
      [
        { content: 'Tempat', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
        { content: sanitizePdfText(opr.tempat || '-') },
        { content: 'Kehadiran', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
        {
          content: `L: ${opr.kehadiranLelaki} | P: ${opr.kehadiranPerempuan} | Jumlah: ${totalHadir}/${opr.jumlahAhli} (${peratus}%)`,
        },
      ],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: [8, 43, 102],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    styles: { fontSize: 8.5, cellPadding: 3, valign: 'top', textColor: [51, 65, 85] },
    head: [['OBJEKTIF AKTIVITI', 'PELAKSANAAN AKTIVITI']],
    body: [
      [sanitizePdfText(opr.objektif || '-'), sanitizePdfText(opr.aktiviti || '-')],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: [8, 43, 102],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    styles: { fontSize: 8.5, cellPadding: 3, valign: 'top', textColor: [51, 65, 85] },
    head: [['KEKUATAN / IMPAK', 'CADANGAN PENAMBAHBAIKAN']],
    body: [
      [sanitizePdfText(opr.kekuatan || '-'), sanitizePdfText(opr.penambahbaikan || '-')],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;

  // Embedded photo if available and loadable
  if (opr.imageUrl && (/^https?:\/\//i.test(opr.imageUrl) || opr.imageUrl.startsWith('data:image/'))) {
    const img = await loadImageToJpeg(opr.imageUrl, 1000);
    if (img) {
      const boxW = pageWidth - margin * 2;
      const maxH = 62;
      const ratio = Math.min(boxW / img.width, maxH / img.height);
      const drawW = img.width * ratio;
      const drawH = img.height * ratio;
      if (y + drawH + 18 > doc.internal.pageSize.getHeight() - 16) {
        doc.addPage();
        y = 18;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text('LAMPIRAN BERGAMBAR AKTIVITI', margin, y);
      y += 3;
      doc.setDrawColor(203, 213, 225);
      doc.rect(margin, y, boxW, drawH + 4);
      doc.addImage(img.dataUrl, 'JPEG', margin + (boxW - drawW) / 2, y + 2, drawW, drawH);
      y += drawH + 9;
    }
  }

  if (y + 22 > doc.internal.pageSize.getHeight() - 16) {
    doc.addPage();
    y = 20;
  }

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Disediakan oleh:', margin, y);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(sanitizePdfText(opr.guruPelapor || 'Guru Penasihat'), margin, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(sanitizePdfText(`Guru Penasihat ${unit.name}`), margin, y + 9.5);

  addPageFooters(doc, `${SCHOOL_FULL_NAME} | OPR ${unit.name} (${year})`);
  return doc;
}

// 2. MINIT MESYUARAT
export async function buildMinitMesyuaratPdf(
  unit: KokurikulumUnit,
  year: SchoolYear,
  meeting: UnitMeeting
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const crest = await getCrestDataUrl();
  const margin = 14;
  const pageWidth = doc.internal.pageSize.getWidth();
  const maxW = pageWidth - margin * 2;

  let y = addOfficialHeader(
    doc,
    crest,
    `MINIT MESYUARAT | ${unit.name.toUpperCase()}`,
    `${getCategoryLabel(unit.category)} | Tahun ${year}`,
    meeting.bilangan || `Bil. ${year}`
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(sanitizePdfText(meeting.tajuk || 'Mesyuarat Unit'), pageWidth / 2, y + 1, {
    align: 'center',
  });
  y += 6;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [30, 41, 59] },
    body: [
      [
        { content: 'Tarikh', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 34 } },
        { content: sanitizePdfText(meeting.tarikh || '-'), styles: { cellWidth: 50 } },
        { content: 'Masa', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 25 } },
        { content: sanitizePdfText(meeting.masa || '-') },
      ],
      [
        { content: 'Tempat', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
        { content: sanitizePdfText(meeting.tempat || '-'), colSpan: 3 },
      ],
      [
        { content: 'Kehadiran Guru', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
        { content: sanitizePdfText(meeting.kehadiranGuru || '-'), colSpan: 3 },
      ],
      [
        { content: 'Kehadiran Murid', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
        { content: sanitizePdfText(meeting.kehadiranMurid || '-'), colSpan: 3 },
      ],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  const sections = [
    { title: '1.0 Perutusan Pengerusi', body: meeting.perutusan || '-' },
    { title: '2.0 Perkara Berbangkit', body: meeting.perkaraBerbangkit || '-' },
    { title: '3.0 Perbincangan & Laporan Aktiviti', body: meeting.laporanAktiviti || '-' },
    { title: '4.0 Hal-Hal Lain', body: meeting.halLain || '-' },
    { title: '5.0 Ucapan Penangguhan', body: meeting.penangguhan || '-' },
  ];

  for (const sec of sections) {
    if (y > doc.internal.pageSize.getHeight() - 30) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(8, 43, 102);
    doc.text(sanitizePdfText(sec.title), margin, y);
    y += 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(sanitizePdfText(sec.body), maxW - 4);
    for (const line of lines) {
      if (y > doc.internal.pageSize.getHeight() - 18) {
        doc.addPage();
        y = 18;
      }
      doc.text(line, margin + 4, y);
      y += 4.5;
    }
    y += 3;
  }

  if (y + 32 > doc.internal.pageSize.getHeight() - 16) {
    doc.addPage();
    y = 22;
  }
  y += 6;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  const col2X = pageWidth / 2 + 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Disediakan oleh,', margin, y);
  doc.text('Disemak dan disahkan oleh,', col2X, y);

  y += 14;
  doc.setDrawColor(148, 163, 184);
  doc.line(margin, y, margin + 68, y);
  doc.line(col2X, y, col2X + 68, y);

  y += 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(sanitizePdfText(meeting.disediakanOleh || 'Setiausaha Unit'), margin, y);
  doc.text(sanitizePdfText(meeting.disemakOleh || 'Ketua Guru Penasihat'), col2X, y);

  y += 4;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(sanitizePdfText(`Setiausaha ${unit.name}`), margin, y);
  doc.text(sanitizePdfText(`Ketua Guru Penasihat ${unit.name}`), col2X, y);

  addPageFooters(doc, `${SCHOOL_FULL_NAME} | Minit Mesyuarat ${unit.name} (${year})`);
  return doc;
}

// 3. PERLEMBAGAAN UNIT
export async function buildPerlembagaanPdf(
  unit: KokurikulumUnit,
  year: SchoolYear,
  draft: Omit<UnitConstitution, 'id' | 'schoolId' | 'unitId' | 'year' | 'authorUid'>
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const crest = await getCrestDataUrl();
  const margin = 14;
  const maxW = doc.internal.pageSize.getWidth() - margin * 2;

  let y = addOfficialHeader(
    doc,
    crest,
    `PERLEMBAGAAN ${draft.namaUnit.toUpperCase()}`,
    `${getCategoryLabel(unit.category)} | Tahun ${year}`
  );

  const fasals = [
    {
      title: 'Fasal 1: Nama & Alamat',
      body: `${draft.namaUnit}, ${SCHOOL_FULL_NAME}, ${SCHOOL_ADDRESS}.`,
    },
    { title: 'Fasal 2: Matlamat', body: draft.matlamat },
    { title: 'Fasal 3: Keahlian', body: draft.keahlian },
    { title: 'Fasal 4: Jawatankuasa', body: draft.jawatankuasa },
    { title: 'Fasal 5: Kewangan', body: draft.kewangan },
    { title: 'Fasal 6: Peraturan', body: draft.peraturan },
    { title: 'Fasal 7: Pindaan', body: draft.pindaan },
  ];

  for (const f of fasals) {
    if (y > doc.internal.pageSize.getHeight() - 28) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(8, 43, 102);
    doc.text(sanitizePdfText(f.title), margin, y);
    y += 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(sanitizePdfText(f.body || '-'), maxW - 3);
    for (const line of lines) {
      if (y > doc.internal.pageSize.getHeight() - 18) {
        doc.addPage();
        y = 18;
      }
      doc.text(line, margin + 3, y);
      y += 4.5;
    }
    y += 3.5;
  }

  addPageFooters(doc, `${SCHOOL_FULL_NAME} | Perlembagaan ${unit.name} (${year})`);
  return doc;
}

// 4. SENARAI AHLI JAWATANKUASA (AJK)
export async function buildAjkPdf(
  unit: KokurikulumUnit,
  year: SchoolYear,
  members: UnitCommittee[]
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const crest = await getCrestDataUrl();
  const margin = 14;

  let y = addOfficialHeader(
    doc,
    crest,
    `SENARAI AHLI JAWATANKUASA | ${unit.name.toUpperCase()}`,
    `${getCategoryLabel(unit.category)} | Tahun ${year}`
  );

  const guruList = members.filter((m) => m.kategori === 'guru');
  const muridList = members.filter((m) => m.kategori === 'murid');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(8, 43, 102);
  doc.text('A. Jawatankuasa Guru Penasihat', margin, y);
  y += 2.5;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [8, 43, 102], textColor: [255, 255, 255], fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    head: [['Bil', 'Jawatan', 'Nama Guru', 'Peranan / Catatan']],
    body:
      guruList.length > 0
        ? guruList.map((m, i) => [
            String(i + 1),
            sanitizePdfText(m.jawatan),
            sanitizePdfText(m.nama),
            sanitizePdfText(m.kelas || '-'),
          ])
        : [['-', '-', 'Tiada rekod guru penasihat', '-']],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(8, 43, 102);
  doc.text('B. Jawatankuasa Murid', margin, y);
  y += 2.5;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [11, 59, 140], textColor: [255, 255, 255], fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    head: [['Bil', 'Jawatan', 'Nama Murid', 'Kelas']],
    body:
      muridList.length > 0
        ? muridList.map((m, i) => [
            String(i + 1),
            sanitizePdfText(m.jawatan),
            sanitizePdfText(m.nama),
            sanitizePdfText(m.kelas || '-'),
          ])
        : [['-', '-', 'Tiada rekod AJK murid', '-']],
  });

  addPageFooters(doc, `${SCHOOL_FULL_NAME} | Jawatankuasa ${unit.name} (${year})`);
  return doc;
}

// 5. PERANCANGAN AKTIVITI & TAKWIM
export async function buildPlansPdf(
  unit: KokurikulumUnit,
  year: SchoolYear,
  plans: UnitPlan[]
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const crest = await getCrestDataUrl();
  const margin = 14;

  const y = addOfficialHeader(
    doc,
    crest,
    `PERANCANGAN AKTIVITI & TAKWIM | ${unit.name.toUpperCase()}`,
    `${getCategoryLabel(unit.category)} | Tahun ${year}`
  );

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [8, 43, 102], textColor: [255, 255, 255], fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    head: [['Bil', 'Bulan / Minggu', 'Aktiviti & Objektif', 'Sasaran', 'Guru', 'Status']],
    body:
      plans.length > 0
        ? plans.map((p, i) => [
            String(i + 1),
            sanitizePdfText(`${p.bulan}${p.minggu ? ` (${p.minggu})` : ''}`),
            sanitizePdfText(p.objektif ? `${p.aktiviti}\n${p.objektif}` : p.aktiviti),
            sanitizePdfText(p.sasaran || '-'),
            sanitizePdfText(p.guruBertanggungjawab || '-'),
            sanitizePdfText(p.status),
          ])
        : [['-', '-', 'Belum ada perancangan aktiviti direkodkan', '-', '-', '-']],
  });

  addPageFooters(doc, `${SCHOOL_FULL_NAME} | Takwim ${unit.name} (${year})`);
  return doc;
}

// 6. KEAHLIAN & KEHADIRAN P1-P12 (A4 Landscape)
export async function buildAttendancePdf(
  unit: KokurikulumUnit,
  year: SchoolYear,
  students: UnitStudent[]
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const crest = await getCrestDataUrl();
  const margin = 14;

  const y = addOfficialHeader(
    doc,
    crest,
    `REKOD KEAHLIAN & KEHADIRAN (P1 - P12) | ${unit.name.toUpperCase()}`,
    `${getCategoryLabel(unit.category)} | Tahun ${year}`,
    `${students.length} Ahli`
  );

  const headRow = [
    'Bil',
    'Nama Murid',
    'Kelas',
    'Jantina',
    ...ATTENDANCE_SESSIONS,
    'Hadir',
    '%',
  ];

  const bodyRows =
    students.length > 0
      ? students.map((s, idx) => {
          const present = ATTENDANCE_SESSIONS.filter((p) => s.attendance?.[p]).length;
          const pct = Math.round((present / ATTENDANCE_SESSIONS.length) * 100);
          return [
            String(idx + 1),
            sanitizePdfText(s.nama),
            sanitizePdfText(s.kelas || '-'),
            s.jantina,
            ...ATTENDANCE_SESSIONS.map((p) => (s.attendance?.[p] ? '/' : '-')),
            `${present}/12`,
            `${pct}%`,
          ];
        })
      : [['-', 'Belum ada ahli murid didaftarkan', '-', '-', ...ATTENDANCE_SESSIONS.map(() => '-'), '0/12', '0%']];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: [8, 43, 102],
      textColor: [255, 255, 255],
      fontSize: 7.5,
      halign: 'center',
    },
    styles: { fontSize: 7.5, cellPadding: 1.8, halign: 'center' },
    columnStyles: {
      0: { cellWidth: 9 },
      1: { halign: 'left', cellWidth: 58 },
      2: { cellWidth: 20 },
      3: { cellWidth: 12 },
    },
    head: [headRow],
    body: bodyRows,
  });

  addPageFooters(doc, `${SCHOOL_FULL_NAME} | Rekod Kehadiran ${unit.name} (${year})`);
  return doc;
}

// 7. ANALITIK PENGLIBATAN MURID
export async function buildAnalitikPdf(
  unit: KokurikulumUnit,
  year: SchoolYear,
  students: UnitStudent[]
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const crest = await getCrestDataUrl();
  const margin = 14;

  let y = addOfficialHeader(
    doc,
    crest,
    `ANALITIK PENGLIBATAN & KEHADIRAN | ${unit.name.toUpperCase()}`,
    `${getCategoryLabel(unit.category)} | Tahun ${year}`
  );

  const totalStudents = students.length;
  const totalSlots = totalStudents * ATTENDANCE_SESSIONS.length;
  const totalPresent = students.reduce(
    (acc, s) => acc + ATTENDANCE_SESSIONS.filter((p) => s.attendance?.[p]).length,
    0
  );
  const overallRate = totalSlots > 0 ? Math.round((totalPresent / totalSlots) * 100) : 0;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [8, 43, 102], textColor: [255, 255, 255], fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    head: [['Jumlah Ahli Berdaftar', 'Jumlah Kehadiran Direkod', 'Purata Kehadiran Keseluruhan']],
    body: [[String(totalStudents), `${totalPresent} / ${totalSlots}`, `${overallRate}%`]],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(8, 43, 102);
  doc.text('Pecahan Kehadiran Mengikut Perjumpaan (P1 - P12)', margin, y);
  y += 2.5;

  const sessionRows = ATTENDANCE_SESSIONS.map((sess) => {
    const count = students.filter((s) => s.attendance?.[sess]).length;
    const pct = totalStudents > 0 ? Math.round((count / totalStudents) * 100) : 0;
    return [sess, `${count} / ${totalStudents}`, `${pct}%`];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [11, 59, 140], textColor: [255, 255, 255], fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    head: [['Perjumpaan', 'Bilangan Hadir', 'Peratus (%)']],
    body: sessionRows,
  });

  addPageFooters(doc, `${SCHOOL_FULL_NAME} | Analitik ${unit.name} (${year})`);
  return doc;
}

// 8. CARTA ORGANISASI UNIT KOKURIKULUM (A4 Landscape with Portraits!)
export async function buildOrgChartPdf(
  year: SchoolYear,
  slots: OrgChartSlot[],
  slotMemberMap: Record<string, OrgMember | null>,
  extraMembers: OrgMember[]
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;

  // Background tint
  doc.setFillColor(236, 253, 245);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Top Navy Header Band
  doc.setFillColor(15, 41, 88);
  doc.rect(margin, 8, pageWidth - margin * 2, 16, 'F');
  doc.setDrawColor(74, 222, 128);
  doc.setLineWidth(0.7);
  doc.line(margin, 24, pageWidth - margin, 24);

  const crest = await getCrestDataUrl();
  if (crest) {
    try {
      doc.addImage(crest, 'JPEG', margin + 3, 9.5, 13, 13);
    } catch {
      // ignore
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('CARTA ORGANISASI UNIT KOKURIKULUM SEKOLAH', pageWidth / 2, 14.5, {
    align: 'center',
  });
  doc.setTextColor(134, 239, 172);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(
    sanitizePdfText(`${SCHOOL_FULL_NAME.toUpperCase()} | TAHUN ${year}`),
    pageWidth / 2,
    20,
    { align: 'center' }
  );

  // Preload slot portraits in parallel
  const portraitCache: Record<string, string | null> = {};
  await Promise.all(
    slots
      .filter((s) => !s.titleOnly)
      .map(async (s) => {
        const photoUrl = slotMemberMap[s.slotKey]?.photoUrl;
        if (photoUrl) {
          const loaded = await loadImageToJpeg(photoUrl, 360);
          portraitCache[s.slotKey] = loaded?.dataUrl ?? null;
        } else {
          portraitCache[s.slotKey] = null;
        }
      })
  );

  const drawOrgBox = (
    slotKey: string,
    cx: number,
    topY: number,
    w: number,
    h: number
  ) => {
    const slot = slots.find((s) => s.slotKey === slotKey);
    if (!slot) return;
    const member = slotMemberMap[slotKey];
    const x = cx - w / 2;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(15, 41, 88);
    doc.setLineWidth(0.45);
    doc.roundedRect(x, topY, w, h, 1.5, 1.5, 'FD');

    // Card header bar
    const headH = slot.titleOnly && !slot.subItems ? h : 8.5;
    doc.setFillColor(15, 41, 88);
    doc.roundedRect(x, topY, w, headH, 1.5, 1.5, 'F');
    if (headH < h) {
      doc.rect(x, topY + headH - 1.5, w, 1.5, 'F');
    }

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    const titleLines = doc.splitTextToSize(sanitizePdfText(slot.jawatan), w - 3);
    const titleStartY =
      headH === h
        ? topY + h / 2 - ((titleLines.length - 1) * 2.5) / 2 + 1
        : topY + 3.4;
    titleLines.slice(0, 3).forEach((ln: string, i: number) => {
      doc.text(ln, cx, titleStartY + i * 2.8, { align: 'center' });
    });

    if (slot.subItems && slot.subItems.length > 0) {
      let itemY = topY + headH + 4;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.3);
      doc.setTextColor(15, 41, 88);
      for (const sub of slot.subItems) {
        doc.text(sanitizePdfText(`* ${sub.label}`), x + 3.5, itemY);
        itemY += 4.3;
      }
      return;
    }

    if (slot.titleOnly) return;

    // Portrait + Name
    const photo = portraitCache[slotKey];
    const photoH = Math.max(10, h - headH - 8.5);
    const photoW = Math.min(w - 6, photoH * 0.85);
    const photoX = cx - photoW / 2;
    const photoY = topY + headH + 1.5;

    doc.setDrawColor(52, 211, 153);
    doc.setFillColor(236, 253, 245);
    doc.rect(photoX, photoY, photoW, photoH, 'FD');

    if (photo) {
      try {
        doc.addImage(photo, 'JPEG', photoX, photoY, photoW, photoH);
      } catch {
        // ignore
      }
    }

    const nameText = sanitizePdfText(member?.nama || 'Belum Diisi');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(member?.nama ? 15 : 148, member?.nama ? 23 : 163, member?.nama ? 42 : 184);
    const nameLines = doc.splitTextToSize(nameText, w - 3);
    doc.text(nameLines[0] || '', cx, topY + h - 2.3, { align: 'center' });
  };

  // Connector style
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    doc.setDrawColor(15, 41, 88);
    doc.setLineWidth(0.45);
    doc.line(x1, y1, x2, y2);
  };

  // Level 1: Pengerusi
  const l1Y = 27;
  const l1H = 29;
  drawOrgBox('pengerusi', pageWidth / 2, l1Y, 44, l1H);

  // Level 2: 4 Naib Pengerusi
  const l2Y = 61;
  const l2H = 29;
  const l2Cols = [44, 111, 186, 253];
  line(pageWidth / 2, l1Y + l1H, pageWidth / 2, l1Y + l1H + 2.5);
  line(l2Cols[0], l1Y + l1H + 2.5, l2Cols[3], l1Y + l1H + 2.5);
  l2Cols.forEach((cx) => line(cx, l1Y + l1H + 2.5, cx, l2Y));
  drawOrgBox('naib_pengerusi_1', l2Cols[0], l2Y, 44, l2H);
  drawOrgBox('naib_pengerusi_2', l2Cols[1], l2Y, 44, l2H);
  drawOrgBox('naib_pengerusi_3', l2Cols[2], l2Y, 44, l2H);
  drawOrgBox('naib_pengerusi_4', l2Cols[3], l2Y, 44, l2H);

  // Level 3: Setiausaha Kokurikulum & Setiausaha Sukan
  const l3Y = 96;
  const l3H = 29;
  const suKokuX = 77.5;
  const suSukanX = 219.5;
  line(l2Cols[0], l2Y + l2H, l2Cols[0], l2Y + l2H + 3);
  line(l2Cols[0], l2Y + l2H + 3, suSukanX, l2Y + l2H + 3);
  line(suKokuX, l2Y + l2H + 3, suKokuX, l3Y);
  line(suSukanX, l2Y + l2H + 3, suSukanX, l3Y);
  drawOrgBox('setiausaha_kokurikulum', suKokuX, l3Y, 46, l3H);
  drawOrgBox('setiausaha_sukan', suSukanX, l3Y, 46, l3H);

  // Level 4: 4 Penyelaras / Guru Rumah Sukan
  const l4Y = 131;
  const l4H = 31;
  const c1 = 44;
  const c2 = 111;
  const c3 = 186;
  const c4 = 253;

  // Under SU Koku
  line(suKokuX, l3Y + l3H, suKokuX, l3Y + l3H + 3);
  line(c1, l3Y + l3H + 3, c2, l3Y + l3H + 3);
  line(c1, l3Y + l3H + 3, c1, l4Y);
  line(c2, l3Y + l3H + 3, c2, l4Y);

  // Under SU Sukan
  line(suSukanX, l3Y + l3H, suSukanX, l3Y + l3H + 3);
  line(c3, l3Y + l3H + 3, c4, l3Y + l3H + 3);
  line(c3, l3Y + l3H + 3, c3, l4Y);
  line(c4, l3Y + l3H + 3, c4, l4Y);

  drawOrgBox('penyelaras_kelab_persatuan', c1, l4Y, 44, l4H);
  drawOrgBox('penyelaras_badan_beruniform', c2, l4Y, 44, l4H);
  drawOrgBox('guru_rumah_sukan', c3, l4Y, 44, l4H);
  drawOrgBox('penyelaras_sukan_1m1s', c4, l4Y, 46, l4H);

  // Level 5: 3 Guru Penasihat (titleOnly)
  const l5Y = 169;
  const l5H = 16;
  line(c1, l4Y + l4H, c1, l5Y);
  line(c2, l4Y + l4H, c2, l5Y);
  line(c4, l4Y + l4H, c4, l5Y);
  drawOrgBox('guru_penasihat_kelab_persatuan', c1, l5Y, 44, l5H);
  drawOrgBox('guru_penasihat_badan_beruniform', c2, l5Y, 44, l5H);
  drawOrgBox('guru_penasihat_sukan_permainan', c4, l5Y, 46, l5H);

  // Extra positions table on Page 2 if present
  if (extraMembers.length > 0) {
    doc.addPage('a4', 'portrait');
    const y2 = addOfficialHeader(
      doc,
      crest,
      `JAWATAN TAMBAHAN CARTA ORGANISASI (${year})`,
      'Senarai Jawatankuasa Sokongan Unit Kokurikulum'
    );
    autoTable(doc, {
      startY: y2,
      margin: { left: 14, right: 14 },
      theme: 'grid',
      headStyles: { fillColor: [15, 41, 88], textColor: [255, 255, 255], fontSize: 8.5 },
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      head: [['Bil', 'Nama Individu', 'Jawatan', 'Bahagian']],
      body: extraMembers.map((m, idx) => [
        String(idx + 1),
        sanitizePdfText(m.nama),
        sanitizePdfText(m.jawatan),
        sanitizePdfText(m.bahagian),
      ]),
    });
  }

  addPageFooters(doc, `${SCHOOL_FULL_NAME} | Carta Organisasi Kokurikulum (${year})`);
  return doc;
}

// 9. PENYERTAAN & PENCAPAIAN MURID (A4 Landscape)
export async function buildPencapaianPdf(
  year: SchoolYear,
  achievements: Achievement[],
  unitName?: string
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const crest = await getCrestDataUrl();
  const margin = 14;

  const y = addOfficialHeader(
    doc,
    crest,
    unitName
      ? `REKOD PENYERTAAN & PENCAPAIAN | ${unitName.toUpperCase()}`
      : `REKOD PENYERTAAN & PENCAPAIAN MURID`,
    `Unit Kokurikulum SMK Mergong | Tahun ${year}`,
    `${achievements.length} Rekod`
  );

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [8, 43, 102], textColor: [255, 255, 255], fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2.2 },
    head: [
      ['Bil', 'Tarikh', 'Nama Murid', 'Kelas', 'Unit Kokurikulum', 'Pertandingan / Program', 'Peringkat', 'Pencapaian'],
    ],
    body:
      achievements.length > 0
        ? achievements.map((a, idx) => [
            String(idx + 1),
            sanitizePdfText(a.tarikh || '-'),
            sanitizePdfText(a.namaMurid),
            sanitizePdfText(a.kelas || '-'),
            sanitizePdfText(a.unitName),
            sanitizePdfText(a.namaProgram),
            sanitizePdfText(a.peringkat),
            sanitizePdfText(a.pencapaian),
          ])
        : [['-', '-', 'Tiada rekod pencapaian ditemui', '-', '-', '-', '-', '-']],
  });

  addPageFooters(doc, `${SCHOOL_FULL_NAME} | Rekod Pencapaian Kokurikulum (${year})`);
  return doc;
}

// 10. PEKELILING / SPI (KESELURUHAN TANPA PECAHAN TAHUNAN)
export async function buildPekelilingPdf(
  circulars: Circular[]
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const crest = await getCrestDataUrl();
  const margin = 14;

  const y = addOfficialHeader(
    doc,
    crest,
    'SENARAI PEKELILING & SURAT PEKELILING IKHTISAS (SPI)',
    'Unit Kokurikulum SMK Mergong | Arkib Keseluruhan SPI',
    `${circulars.length} Dokumen`
  );

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [8, 43, 102], textColor: [255, 255, 255], fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.5, valign: 'top' },
    head: [['Bil', 'No. Rujukan', 'Kategori', 'Tarikh', 'Tajuk & Ringkasan']],
    body:
      circulars.length > 0
        ? circulars.map((c, idx) => [
            String(idx + 1),
            sanitizePdfText(c.noRujukan),
            sanitizePdfText(c.kategori),
            sanitizePdfText(c.tarikh || '-'),
            sanitizePdfText(`${c.tajuk}\n${c.ringkasan || ''}`.trim()),
          ])
        : [['-', '-', '-', '-', 'Tiada rekod pekeliling atau SPI didaftarkan.']],
  });

  addPageFooters(doc, `${SCHOOL_FULL_NAME} | Senarai Pekeliling & SPI Kokurikulum`);
  return doc;
}

export async function buildCircularItemPdf(item: Circular): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const crest = await getCrestDataUrl();
  const margin = 14;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  let y = addOfficialHeader(
    doc,
    crest,
    'DOKUMEN PEKELILING / SPI KOKURIKULUM',
    `${item.kategori} | ${item.noRujukan}`,
    item.tarikh || 'Rujukan Rasmi'
  );

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    body: [
      [
        { content: 'No. Rujukan', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 36 } },
        { content: sanitizePdfText(item.noRujukan), styles: { fontStyle: 'bold' } },
      ],
      [
        { content: 'Kategori', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
        { content: sanitizePdfText(item.kategori) },
      ],
      [
        { content: 'Tarikh Dikeluarkan', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
        { content: sanitizePdfText(item.tarikh || '-') },
      ],
      [
        { content: 'Tajuk SPI / Pekeliling', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
        { content: sanitizePdfText(item.tajuk), styles: { fontStyle: 'bold' } },
      ],
      ...(item.ringkasan
        ? [[
            { content: 'Ringkasan', styles: { fontStyle: 'bold' as const, fillColor: [248, 250, 252] as [number, number, number] } },
            { content: sanitizePdfText(item.ringkasan) },
          ]]
        : []),
      ...(item.fileName
        ? [[
            { content: 'Fail Dilampirkan', styles: { fontStyle: 'bold' as const, fillColor: [248, 250, 252] as [number, number, number] } },
            { content: sanitizePdfText(item.fileName) },
          ]]
        : []),
      ...(item.pautan
        ? [[
            { content: 'Pautan Rasmi', styles: { fontStyle: 'bold' as const, fillColor: [248, 250, 252] as [number, number, number] } },
            { content: sanitizePdfText(item.pautan) },
          ]]
        : []),
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  if (
    item.fileData &&
    ((item.fileMimeType ?? '').startsWith('image/') ||
      item.fileData.startsWith('data:image/'))
  ) {
    const img = await loadImageToJpeg(item.fileData, 1400);
    if (img) {
      const availW = pageWidth - margin * 2;
      const availH = pageHeight - y - 18;
      if (availH < 45) {
        doc.addPage();
        y = 16;
      }
      const maxH = pageHeight - y - 18;
      const ratio = Math.min(availW / img.width, maxH / img.height);
      const drawW = img.width * ratio;
      const drawH = img.height * ratio;
      doc.setDrawColor(203, 213, 225);
      doc.rect(margin + (availW - drawW) / 2, y, drawW, drawH);
      doc.addImage(img.dataUrl, 'JPEG', margin + (availW - drawW) / 2, y, drawW, drawH);
    }
  } else if (
    item.fileData &&
    (item.fileMimeType === 'text/csv' || /\.csv$/i.test(item.fileName || ''))
  ) {
    const csvText = decodeDataUrlText(item.fileData);
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > 0) {
      const parsed = lines.map((line) =>
        line.split(',').map((cell) => sanitizePdfText(cell.replace(/^"|"$/g, '')))
      );
      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        theme: 'grid',
        headStyles: { fillColor: [8, 43, 102], textColor: [255, 255, 255], fontSize: 8 },
        styles: { fontSize: 8, cellPadding: 2 },
        head: [parsed[0]],
        body: parsed.slice(1),
      });
    }
  }

  addPageFooters(doc, `${SCHOOL_FULL_NAME} | ${item.noRujukan}`);
  return doc;
}

// 11. PAJSK UPLOADED DOCUMENT / IMAGE / CSV -> PDF
function decodeDataUrlText(dataUrl: string): string {
  try {
    const commaIdx = dataUrl.indexOf(',');
    const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

export async function buildPajskMaterialPdf(
  material: PajskMaterial,
  yearLabel: string,
  categoryLabel: string
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const crest = await getCrestDataUrl();
  const margin = 14;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  let y = addOfficialHeader(
    doc,
    crest,
    'DOKUMEN PAJSK | UNIT KOKURIKULUM',
    `${yearLabel} | ${categoryLabel}`,
    material.nilaiGps ? `GPS: ${material.nilaiGps}` : `Tahun ${material.year}`
  );

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    body: [
      [
        { content: 'Tajuk Bahan', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 36 } },
        { content: sanitizePdfText(material.tajuk), styles: { fontStyle: 'bold' } },
      ],
      [
        { content: 'Folder PAJSK', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
        { content: sanitizePdfText(`${yearLabel} - ${categoryLabel}`) },
      ],
      ...(material.nilaiGps
        ? [[
            { content: 'Nilai / Skor GPS', styles: { fontStyle: 'bold' as const, fillColor: [248, 250, 252] as [number, number, number] } },
            { content: sanitizePdfText(material.nilaiGps) },
          ]]
        : []),
      ...(material.catatan
        ? [[
            { content: 'Catatan', styles: { fontStyle: 'bold' as const, fillColor: [248, 250, 252] as [number, number, number] } },
            { content: sanitizePdfText(material.catatan) },
          ]]
        : []),
      ...(material.fileName
        ? [[
            { content: 'Fail Dilampirkan', styles: { fontStyle: 'bold' as const, fillColor: [248, 250, 252] as [number, number, number] } },
            { content: sanitizePdfText(material.fileName) },
          ]]
        : []),
      ...(material.externalUrl
        ? [[
            { content: 'Pautan Luar', styles: { fontStyle: 'bold' as const, fillColor: [248, 250, 252] as [number, number, number] } },
            { content: sanitizePdfText(material.externalUrl) },
          ]]
        : []),
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // If uploaded file is an image, embed the full image scaled nicely on the page
  if (
    material.fileData &&
    (material.fileMimeType.startsWith('image/') ||
      material.fileData.startsWith('data:image/'))
  ) {
    const img = await loadImageToJpeg(material.fileData, 1400);
    if (img) {
      const availW = pageWidth - margin * 2;
      const availH = pageHeight - y - 18;
      if (availH < 45) {
        doc.addPage();
        y = 16;
      }
      const maxH = pageHeight - y - 18;
      const ratio = Math.min(availW / img.width, maxH / img.height);
      const drawW = img.width * ratio;
      const drawH = img.height * ratio;
      doc.setDrawColor(203, 213, 225);
      doc.rect(margin + (availW - drawW) / 2, y, drawW, drawH);
      doc.addImage(img.dataUrl, 'JPEG', margin + (availW - drawW) / 2, y, drawW, drawH);
    }
  } else if (
    material.fileData &&
    (material.fileMimeType === 'text/csv' ||
      /\.csv$/i.test(material.fileName || ''))
  ) {
    const csvText = decodeDataUrlText(material.fileData);
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > 0) {
      const parsed = lines.map((line) =>
        line.split(',').map((cell) => sanitizePdfText(cell.replace(/^"|"$/g, '')))
      );
      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        theme: 'grid',
        headStyles: { fillColor: [8, 43, 102], textColor: [255, 255, 255], fontSize: 8 },
        styles: { fontSize: 8, cellPadding: 2 },
        head: [parsed[0]],
        body: parsed.slice(1),
      });
    }
  }

  addPageFooters(doc, `${SCHOOL_FULL_NAME} | PAJSK ${material.year}`);
  return doc;
}

// 12. GRAF PENCAPAIAN SEMASA KEPUTUSAN PAJSK (2023 - 2027+)
export async function buildPajskGpsTrendPdf(
  points: Array<{
    year: number;
    gpsScore: number | null;
    catatan: string;
    isManual: boolean;
    deltaFromPrev: number | null;
  }>
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const crest = await getCrestDataUrl();
  const margin = 14;
  const pageWidth = doc.internal.pageSize.getWidth();

  const lastYear = points[points.length - 1]?.year ?? 2027;
  let y = addOfficialHeader(
    doc,
    crest,
    `GRAF PENCAPAIAN SEMASA KEPUTUSAN PAJSK (2023 - ${lastYear})`,
    'Unit Kokurikulum SMK Mergong | Analisis Gred Purata Sekolah (GPS)',
    'Rekod Rasmi & Manual'
  );

  const filled = points.filter((p): p is typeof p & { gpsScore: number } => p.gpsScore !== null);
  const minScore = filled.length > 0 ? Math.min(...filled.map((p) => p.gpsScore)) : 1.9;
  const maxScore = filled.length > 0 ? Math.max(...filled.map((p) => p.gpsScore)) : 2.02;
  let axisBest = Math.max(0, Math.floor((minScore - 0.12) * 10) / 10);
  let axisWorst = Math.min(5, Math.ceil((maxScore + 0.14) * 10) / 10);
  if (axisWorst - axisBest < 0.4) {
    axisBest = Math.max(0, Math.round((axisBest - 0.1) * 10) / 10);
    axisWorst = Math.min(5, Math.round((axisBest + 0.5) * 10) / 10);
  }

  // Draw light peach sports-analytics chart box
  const chartX = margin;
  const chartY = y;
  const chartW = pageWidth - margin * 2;
  const chartH = 74;
  doc.setFillColor(255, 241, 229);
  doc.setDrawColor(253, 186, 116);
  doc.roundedRect(chartX, chartY, chartW, chartH, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(11, 59, 140);
  doc.text('PRESTASI PAJSK SMK MERGONG (GPS lebih rendah = lebih cemerlang)', chartX + 4, chartY + 6.5);

  const plotX = chartX + 16;
  const plotY = chartY + 13;
  const plotW = chartW - 22;
  const plotH = 47;
  const plotBottom = plotY + plotH;

  const yPosForScore = (s: number) => {
    const ratio = (axisWorst - s) / Math.max(0.01, axisWorst - axisBest);
    return plotBottom - Math.min(1, Math.max(0.08, ratio)) * plotH;
  };

  // Horizontal gridlines
  for (let i = 0; i <= 4; i += 1) {
    const val = axisBest + ((axisWorst - axisBest) * i) / 4;
    const gy = yPosForScore(val);
    doc.setDrawColor(253, 210, 170);
    doc.setLineWidth(0.25);
    doc.line(plotX, gy, plotX + plotW, gy);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(val.toFixed(2), plotX - 2, gy + 1, { align: 'right' });
  }

  // Baseline
  doc.setDrawColor(194, 65, 12);
  doc.setLineWidth(0.45);
  doc.line(plotX, plotBottom, plotX + plotW, plotBottom);

  const colStep = plotW / Math.max(1, points.length);
  const barW = Math.min(18, colStep * 0.5);
  const barColors: Array<[number, number, number]> = [
    [11, 59, 140],
    [5, 150, 105],
    [217, 119, 6],
    [15, 118, 110],
    [190, 18, 60],
    [109, 40, 217],
  ];

  const lineNodes: Array<{ x: number; y: number }> = [];
  points.forEach((pt, idx) => {
    const cx = plotX + colStep * idx + colStep / 2;
    const bx = cx - barW / 2;

    if (pt.gpsScore !== null) {
      const topY = yPosForScore(pt.gpsScore);
      const bh = Math.max(5, plotBottom - topY);
      const [r, g, b] = barColors[idx % barColors.length];
      doc.setFillColor(r, g, b);
      doc.roundedRect(bx, topY, barW, bh, 1.5, 1.5, 'F');
      lineNodes.push({ x: cx, y: topY });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(pt.gpsScore.toFixed(2), cx, topY - 2, { align: 'center' });
    } else {
      doc.setDrawColor(234, 88, 12);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(bx, plotBottom - plotH * 0.45, barW, plotH * 0.45, 1.5, 1.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(194, 65, 12);
      doc.text('Manual', cx, plotBottom - plotH * 0.22, { align: 'center' });
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(String(pt.year), cx, plotBottom + 5, { align: 'center' });
  });

  if (lineNodes.length >= 2) {
    doc.setDrawColor(234, 88, 12);
    doc.setLineWidth(0.9);
    for (let i = 1; i < lineNodes.length; i += 1) {
      doc.line(lineNodes[i - 1].x, lineNodes[i - 1].y, lineNodes[i].x, lineNodes[i].y);
    }
    lineNodes.forEach((n) => {
      doc.setFillColor(245, 158, 11);
      doc.setDrawColor(255, 255, 255);
      doc.circle(n.x, n.y, 1.4, 'FD');
    });
  }

  y = chartY + chartH + 8;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [8, 43, 102], textColor: [255, 255, 255], fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    head: [['Tahun', 'Nilai GPS PAJSK', 'Perubahan', 'Kaedah Rekod', 'Catatan']],
    body: points.map((p) => [
      String(p.year),
      p.gpsScore !== null ? p.gpsScore.toFixed(2) : 'Belum Diisi',
      p.deltaFromPrev !== null
        ? p.deltaFromPrev <= 0
          ? `Naik ${Math.abs(p.deltaFromPrev).toFixed(2)}`
          : `+${p.deltaFromPrev.toFixed(2)}`
        : '-',
      p.isManual || p.year >= 2027 ? 'Pengisian Manual' : 'Rekod Rasmi',
      sanitizePdfText(p.catatan || '-'),
    ]),
  });

  addPageFooters(doc, `${SCHOOL_FULL_NAME} | Graf Pencapaian GPS PAJSK`);
  return doc;
}
