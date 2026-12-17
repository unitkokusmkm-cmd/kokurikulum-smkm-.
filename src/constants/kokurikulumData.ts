import type { SchoolYear, UnitCategory } from '../types';

export const SCHOOL_ID = 'smk-mergong' as const;
export const SCHOOL_NAME = 'SMK Mergong';
export const SCHOOL_FULL_NAME = 'Sekolah Menengah Kebangsaan Mergong';
export const SCHOOL_ADDRESS = 'Lebuhraya Sultanah Bahiyah, 05350 Alor Setar, Kedah';
export const SCHOOL_PHONE = '04-7315394';
export const SCHOOL_MOTTO = 'Beradab · Berakhlak · Cemerlang';
export const SCHOOL_TAGLINE = 'Berilmu · Berbakti · Sejak 1989';
export const ADMIN_EMAIL = 'unitkokusmkm@gmail.com';
export const AVAILABLE_YEARS: SchoolYear[] = [2026, 2027];

export const UNIT_FOLDERS: {
  id: UnitCategory;
  code: string;
  label: string;
  shortLabel: string;
  description: string;
  hasPerlembagaan: boolean;
}[] = [
  {
    id: 'badan_beruniform',
    code: 'a',
    label: 'Badan Beruniform',
    shortLabel: 'Beruniform',
    description: 'Pasukan pakaian seragam, disiplin kepimpinan dan perkhemahan.',
    hasPerlembagaan: true,
  },
  {
    id: 'kelab_persatuan',
    code: 'b',
    label: 'Kelab & Persatuan',
    shortLabel: 'Kelab & Persatuan',
    description: 'Akademik, STEM, kebudayaan, kerjaya dan keusahawanan murid.',
    hasPerlembagaan: true,
  },
  {
    id: 'sukan_permainan',
    code: 'c',
    label: 'Sukan & Permainan',
    shortLabel: 'Sukan & Permainan',
    description: 'Sukan berpasukan, olahraga, seni bela diri dan permainan minda.',
    hasPerlembagaan: true,
  },
  {
    id: 'rumah_sukan',
    code: 'd',
    label: 'Rumah Sukan',
    shortLabel: 'Rumah Sukan',
    description: 'Pengurusan rumah sukan kejohanan tahunan dan merentas desa.',
    hasPerlembagaan: false,
  },
];

export const UNIT_FOLDER_THEMES: Record<
  UnitCategory,
  {
    boxBg: string;
    headerBorder: string;
    topBar: string;
    titleText: string;
    descText: string;
    iconBg: string;
    countBadge: string;
    unitChip: string;
    unitCard: string;
    tabActive: string;
  }
> = {
  badan_beruniform: {
    boxBg: 'bg-gradient-to-br from-sky-100/90 via-blue-50/95 to-cyan-100/85 border-sky-300',
    headerBorder: 'border-sky-200/80',
    topBar: 'border-t-4 border-t-sky-500',
    titleText: 'text-sky-900',
    descText: 'text-sky-800/80',
    iconBg: 'bg-sky-500 text-white shadow-xs',
    countBadge: 'bg-white/90 text-sky-900 border-sky-200',
    unitChip: 'bg-white/90 text-slate-800 border-sky-200 hover:border-sky-500 hover:bg-sky-50 hover:text-sky-900',
    unitCard: 'bg-white/95 border-sky-200 hover:border-sky-500',
    tabActive: 'bg-sky-600 text-white shadow-sm',
  },
  kelab_persatuan: {
    boxBg: 'bg-gradient-to-br from-amber-100/90 via-yellow-50/95 to-orange-100/85 border-amber-300',
    headerBorder: 'border-amber-200/80',
    topBar: 'border-t-4 border-t-amber-500',
    titleText: 'text-amber-950',
    descText: 'text-amber-900/80',
    iconBg: 'bg-amber-500 text-white shadow-xs',
    countBadge: 'bg-white/90 text-amber-950 border-amber-200',
    unitChip: 'bg-white/90 text-slate-800 border-amber-200 hover:border-amber-500 hover:bg-amber-50 hover:text-amber-950',
    unitCard: 'bg-white/95 border-amber-200 hover:border-amber-500',
    tabActive: 'bg-amber-500 text-slate-950 shadow-sm',
  },
  sukan_permainan: {
    boxBg: 'bg-gradient-to-br from-rose-100/90 via-pink-50/95 to-orange-100/80 border-rose-300',
    headerBorder: 'border-rose-200/80',
    topBar: 'border-t-4 border-t-rose-500',
    titleText: 'text-rose-950',
    descText: 'text-rose-900/80',
    iconBg: 'bg-rose-500 text-white shadow-xs',
    countBadge: 'bg-white/90 text-rose-950 border-rose-200',
    unitChip: 'bg-white/90 text-slate-800 border-rose-200 hover:border-rose-500 hover:bg-rose-50 hover:text-rose-950',
    unitCard: 'bg-white/95 border-rose-200 hover:border-rose-500',
    tabActive: 'bg-rose-500 text-white shadow-sm',
  },
  rumah_sukan: {
    boxBg: 'bg-gradient-to-br from-emerald-100/90 via-teal-50/95 to-lime-100/85 border-emerald-300',
    headerBorder: 'border-emerald-200/80',
    topBar: 'border-t-4 border-t-emerald-500',
    titleText: 'text-emerald-950',
    descText: 'text-emerald-900/80',
    iconBg: 'bg-emerald-600 text-white shadow-xs',
    countBadge: 'bg-white/90 text-emerald-950 border-emerald-200',
    unitChip: 'bg-white/90 text-slate-800 border-emerald-200 hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-950',
    unitCard: 'bg-white/95 border-emerald-200 hover:border-emerald-500',
    tabActive: 'bg-emerald-600 text-white shadow-sm',
  },
};

export interface SeedUnitDef {
  id: string;
  name: string;
  category: UnitCategory;
  order: number;
}

export const INITIAL_UNITS: SeedUnitDef[] = [
  // a) Badan Beruniform
  { id: 'bb_kadet_polis', name: 'Kadet Polis', category: 'badan_beruniform', order: 1 },
  { id: 'bb_kadet_bomba', name: 'Kadet Bomba', category: 'badan_beruniform', order: 2 },
  { id: 'bb_kadet_jpj', name: 'Kadet JPJ', category: 'badan_beruniform', order: 3 },
  { id: 'bb_krs', name: 'Kadet Remaja Sekolah (KRS)', category: 'badan_beruniform', order: 4 },
  { id: 'bb_pengakap', name: 'Pengakap', category: 'badan_beruniform', order: 5 },
  { id: 'bb_bssm', name: 'Bulan Sabit Merah Malaysia (BSSM)', category: 'badan_beruniform', order: 6 },
  { id: 'bb_ppim', name: 'Puteri Islam (PPIM)', category: 'badan_beruniform', order: 7 },
  { id: 'bb_pengakap_ppki', name: 'Pengakap PPKI', category: 'badan_beruniform', order: 8 },

  // b) Kelab & Persatuan
  { id: 'kp_bahasa_melayu', name: 'Bahasa Melayu', category: 'kelab_persatuan', order: 1 },
  { id: 'kp_bahasa_inggeris', name: 'Bahasa Inggeris', category: 'kelab_persatuan', order: 2 },
  { id: 'kp_agama_islam', name: 'Agama Islam', category: 'kelab_persatuan', order: 3 },
  { id: 'kp_psv', name: 'Pendidikan Seni Visual', category: 'kelab_persatuan', order: 4 },
  { id: 'kp_sejarah', name: 'Sejarah', category: 'kelab_persatuan', order: 5 },
  { id: 'kp_stem', name: 'STEM', category: 'kelab_persatuan', order: 6 },
  { id: 'kp_kjr', name: 'Keselamatan Jalan Raya', category: 'kelab_persatuan', order: 7 },
  { id: 'kp_pelancongan', name: 'Pelancongan', category: 'kelab_persatuan', order: 8 },
  { id: 'kp_kerjaya', name: 'Kerjaya', category: 'kelab_persatuan', order: 9 },
  { id: 'kp_ict', name: 'Komputer / ICT', category: 'kelab_persatuan', order: 10 },
  { id: 'kp_seni_muzik_tari', name: 'Seni & Muzik', category: 'kelab_persatuan', order: 11 },
  { id: 'kp_usahawan_muda', name: 'Usahawan Muda', category: 'kelab_persatuan', order: 12 },
  { id: 'kp_usahawan_muda_ppki', name: 'Usahawan Muda PPKI', category: 'kelab_persatuan', order: 13 },

  // c) Sukan & Permainan
  { id: 'sp_bola_sepak', name: 'Bola Sepak', category: 'sukan_permainan', order: 1 },
  { id: 'sp_bola_baling', name: 'Bola Baling', category: 'sukan_permainan', order: 2 },
  { id: 'sp_bola_tampar', name: 'Bola Tampar', category: 'sukan_permainan', order: 3 },
  { id: 'sp_bola_jaring', name: 'Bola Jaring', category: 'sukan_permainan', order: 4 },
  { id: 'sp_badminton', name: 'Badminton', category: 'sukan_permainan', order: 5 },
  { id: 'sp_sepak_takraw', name: 'Sepak Takraw', category: 'sukan_permainan', order: 6 },
  { id: 'sp_hoki', name: 'Hoki', category: 'sukan_permainan', order: 7 },
  { id: 'sp_olahraga', name: 'Olahraga', category: 'sukan_permainan', order: 8 },
  { id: 'sp_boules', name: 'Boules', category: 'sukan_permainan', order: 9 },
  { id: 'sp_catur', name: 'Catur', category: 'sukan_permainan', order: 10 },
  { id: 'sp_taekwondo', name: 'Taekwondo', category: 'sukan_permainan', order: 11 },
  { id: 'sp_silat', name: 'Silat', category: 'sukan_permainan', order: 12 },
  { id: 'sp_boules_ppki', name: 'Boules PPKI', category: 'sukan_permainan', order: 13 },

  // d) Rumah Sukan
  { id: 'rs_merah_1', name: 'Merah', category: 'rumah_sukan', order: 1 },
  { id: 'rs_kuning', name: 'Kuning', category: 'rumah_sukan', order: 2 },
  { id: 'rs_biru', name: 'Biru', category: 'rumah_sukan', order: 3 },
  { id: 'rs_merah_2', name: 'Hijau', category: 'rumah_sukan', order: 4 },
  { id: 'rs_ungu_ppki', name: 'Ungu PPKI', category: 'rumah_sukan', order: 5 },
];

export const ATTENDANCE_SESSIONS = [
  'P1', 'P2', 'P3', 'P4', 'P5', 'P6',
  'P7', 'P8', 'P9', 'P10', 'P11', 'P12',
];

export interface OrgChartSlot {
  slotKey: string;
  jawatan: string;
  bahagian: 'Pentadbiran' | 'Penyelaras' | 'Setiausaha' | 'AJK';
  order: number;
  titleOnly?: boolean;
  subItems?: Array<{ label: string; dotClass?: string }>;
}

export const ORG_CHART_SLOTS: OrgChartSlot[] = [
  { slotKey: 'pengerusi', jawatan: 'PENGERUSI (PENGETUA)', bahagian: 'Pentadbiran', order: 1 },
  { slotKey: 'naib_pengerusi_1', jawatan: 'NAIB PENGERUSI 1 (PK KOKURIKULUM)', bahagian: 'Pentadbiran', order: 2 },
  { slotKey: 'naib_pengerusi_2', jawatan: 'NAIB PENGERUSI 2 (PK PENTADBIRAN)', bahagian: 'Pentadbiran', order: 3 },
  { slotKey: 'naib_pengerusi_3', jawatan: 'NAIB PENGERUSI 3 (PK HEM)', bahagian: 'Pentadbiran', order: 4 },
  { slotKey: 'naib_pengerusi_4', jawatan: 'NAIB PENGERUSI 4 (PK PPKI)', bahagian: 'Pentadbiran', order: 5 },
  { slotKey: 'setiausaha_kokurikulum', jawatan: 'SETIAUSAHA KOKURIKULUM', bahagian: 'Setiausaha', order: 6 },
  { slotKey: 'setiausaha_sukan', jawatan: 'SETIAUSAHA SUKAN', bahagian: 'Setiausaha', order: 7 },
  { slotKey: 'penyelaras_kelab_persatuan', jawatan: 'PENYELARAS KELAB/PERSATUAN', bahagian: 'Penyelaras', order: 8 },
  { slotKey: 'penyelaras_badan_beruniform', jawatan: 'PENYELARAS BADAN BERUNIFORM', bahagian: 'Penyelaras', order: 9 },
  {
    slotKey: 'guru_rumah_sukan',
    jawatan: 'GURU RUMAH SUKAN',
    bahagian: 'AJK',
    order: 10,
    titleOnly: true,
    subItems: [
      { label: 'RUMAH MERAH', dotClass: 'bg-[#C8102E]' },
      { label: 'RUMAH HIJAU', dotClass: 'bg-emerald-700' },
      { label: 'RUMAH BIRU', dotClass: 'bg-[#0B3B8C]' },
      { label: 'RUMAH KUNING', dotClass: 'bg-[#F5C400]' },
      { label: 'RUMAH UNGU (PPKI)', dotClass: 'bg-purple-700' },
    ],
  },
  { slotKey: 'penyelaras_sukan_1m1s', jawatan: 'PENYELARAS KELAB SUKAN & PERMAINAN/ 1M1S', bahagian: 'Penyelaras', order: 11 },
  { slotKey: 'guru_penasihat_kelab_persatuan', jawatan: 'GURU PENASIHAT KELAB/ PERSATUAN', bahagian: 'AJK', order: 12, titleOnly: true },
  { slotKey: 'guru_penasihat_badan_beruniform', jawatan: 'GURU PENASIHAT PASUKAN BADAN BERUNIFORM', bahagian: 'AJK', order: 13, titleOnly: true },
  { slotKey: 'guru_penasihat_sukan_permainan', jawatan: 'GURU PENASIHAT KELAB SUKAN & PERMAINAN', bahagian: 'AJK', order: 14, titleOnly: true },
];

export const DEFAULT_ORG_TEMPLATE: Array<{
  nama: string;
  jawatan: string;
  bahagian: 'Pentadbiran' | 'Penyelaras' | 'Setiausaha' | 'AJK';
  order: number;
  slotKey?: string;
  photoUrl?: string;
}> = [
  { slotKey: 'pengerusi', nama: 'Pengetua SMK Mergong', jawatan: 'PENGERUSI (PENGETUA)', bahagian: 'Pentadbiran', order: 1, photoUrl: '' },
  { slotKey: 'naib_pengerusi_1', nama: 'Penolong Kanan Kokurikulum', jawatan: 'NAIB PENGERUSI 1 (PK KOKURIKULUM)', bahagian: 'Pentadbiran', order: 2, photoUrl: '' },
  { slotKey: 'naib_pengerusi_2', nama: 'Penolong Kanan Pentadbiran', jawatan: 'NAIB PENGERUSI 2 (PK PENTADBIRAN)', bahagian: 'Pentadbiran', order: 3, photoUrl: '' },
  { slotKey: 'naib_pengerusi_3', nama: 'Penolong Kanan HEM', jawatan: 'NAIB PENGERUSI 3 (PK HEM)', bahagian: 'Pentadbiran', order: 4, photoUrl: '' },
  { slotKey: 'naib_pengerusi_4', nama: 'Penolong Kanan PPKI', jawatan: 'NAIB PENGERUSI 4 (PK PPKI)', bahagian: 'Pentadbiran', order: 5, photoUrl: '' },
  { slotKey: 'setiausaha_kokurikulum', nama: 'Setiausaha Kokurikulum', jawatan: 'SETIAUSAHA KOKURIKULUM', bahagian: 'Setiausaha', order: 6, photoUrl: '' },
  { slotKey: 'setiausaha_sukan', nama: 'Setiausaha Sukan', jawatan: 'SETIAUSAHA SUKAN', bahagian: 'Setiausaha', order: 7, photoUrl: '' },
  { slotKey: 'penyelaras_kelab_persatuan', nama: 'Penyelaras Kelab / Persatuan', jawatan: 'PENYELARAS KELAB/PERSATUAN', bahagian: 'Penyelaras', order: 8, photoUrl: '' },
  { slotKey: 'penyelaras_badan_beruniform', nama: 'Penyelaras Badan Beruniform', jawatan: 'PENYELARAS BADAN BERUNIFORM', bahagian: 'Penyelaras', order: 9, photoUrl: '' },
  { slotKey: 'guru_rumah_sukan', nama: 'Guru Rumah Sukan', jawatan: 'GURU RUMAH SUKAN', bahagian: 'AJK', order: 10, photoUrl: '' },
  { slotKey: 'penyelaras_sukan_1m1s', nama: 'Penyelaras Sukan & Permainan / 1M1S', jawatan: 'PENYELARAS KELAB SUKAN & PERMAINAN/ 1M1S', bahagian: 'Penyelaras', order: 11, photoUrl: '' },
  { slotKey: 'guru_penasihat_kelab_persatuan', nama: 'Guru Penasihat Kelab / Persatuan', jawatan: 'GURU PENASIHAT KELAB/ PERSATUAN', bahagian: 'AJK', order: 12, photoUrl: '' },
  { slotKey: 'guru_penasihat_badan_beruniform', nama: 'Guru Penasihat Pasukan Badan Beruniform', jawatan: 'GURU PENASIHAT PASUKAN BADAN BERUNIFORM', bahagian: 'AJK', order: 13, photoUrl: '' },
  { slotKey: 'guru_penasihat_sukan_permainan', nama: 'Guru Penasihat Kelab Sukan & Permainan', jawatan: 'GURU PENASIHAT KELAB SUKAN & PERMAINAN', bahagian: 'AJK', order: 14, photoUrl: '' },
];

export const DEFAULT_CIRCULARS_TEMPLATE: Array<{
  noRujukan: string;
  tajuk: string;
  tarikh: string;
  kategori: 'SPI KPM' | 'Pekeliling JPN' | 'Surat Siaran Sekolah' | 'Garis Panduan';
  ringkasan: string;
  pautan: string;
}> = [
  {
    noRujukan: 'SPI Bil. 2/2007',
    tajuk: 'Pelaksanaan dan Peruntukan Waktu Kokurikulum Sekolah Menengah',
    tarikh: '2007-01-15',
    kategori: 'SPI KPM',
    ringkasan: 'Rujukan ketetapan masa perjumpaan mingguan serta penglibatan wajib murid dalam tiga komponen utama kokurikulum.',
    pautan: 'https://www.moe.gov.my',
  },
  {
    noRujukan: 'SPI Bil. 8/2007',
    tajuk: 'Pemakaian Pakaian Seragam Kokurikulum dan Perhimpunan Bulanan',
    tarikh: '2007-08-07',
    kategori: 'SPI KPM',
    ringkasan: 'Tatacara pemakaian uniform pasukan badan beruniform setiap hari Rabu serta penyelarasan perhimpunan bulanan sekolah.',
    pautan: 'https://www.moe.gov.my',
  },
  {
    noRujukan: 'SPI Pengurusan Luar',
    tajuk: 'Tatacara Kelulusan Program Kokurikulum Bersama Agensi Luar',
    tarikh: '2018-04-20',
    kategori: 'Garis Panduan',
    ringkasan: 'Prosedur permohonan kebenaran pihak luar dan aspek keselamatan murid bagi aktiviti kokurikulum anjuran luar.',
    pautan: 'https://www.moe.gov.my',
  },
];

export const PAJSK_YEARS: Array<{
  year: 2023 | 2024 | 2025 | 2026 | 2027;
  code: string;
  label: string;
}> = [
  { year: 2023, code: 'A', label: 'TAHUN 2023' },
  { year: 2024, code: 'B', label: 'TAHUN 2024' },
  { year: 2025, code: 'C', label: 'TAHUN 2025' },
  { year: 2026, code: 'D', label: 'TAHUN 2026' },
  { year: 2027, code: 'E', label: 'TAHUN 2027' },
];

export const PAJSK_CATEGORIES: Array<{
  id: 'gps_keseluruhan' | 'gps_badan_beruniform' | 'gps_sukan_permainan' | 'gps_kelab_persatuan';
  label: string;
  description: string;
}> = [
  {
    id: 'gps_keseluruhan',
    label: 'PENCAPAIAN GPS KOKU KESELURUHAN',
    description: 'Analisis dan dokumen pencapaian Gred Purata Sekolah (GPS) Kokurikulum keseluruhan.',
  },
  {
    id: 'gps_badan_beruniform',
    label: 'GPS BADAN BERUNIFORM',
    description: 'Bahan dan laporan pencapaian GPS komponen Pasukan Badan Beruniform.',
  },
  {
    id: 'gps_sukan_permainan',
    label: 'GPS SUKAN & PERMAINAN',
    description: 'Bahan dan laporan pencapaian GPS komponen Kelab Sukan & Permainan.',
  },
  {
    id: 'gps_kelab_persatuan',
    label: 'GPS KELAB & PERSATUAN',
    description: 'Bahan dan laporan pencapaian GPS komponen Kelab & Persatuan.',
  },
];

export const DEFAULT_PAJSK_GPS_SCORES: Array<{
  year: number;
  gpsScore: number;
  catatan: string;
  isManual: boolean;
}> = [
  { year: 2023, gpsScore: 2.02, catatan: 'Pencapaian GPS PAJSK Tahun 2023', isManual: false },
  { year: 2024, gpsScore: 1.97, catatan: 'Peningkatan pencapaian GPS Tahun 2024', isManual: false },
  { year: 2025, gpsScore: 1.95, catatan: 'Peningkatan berterusan GPS Tahun 2025', isManual: false },
  { year: 2026, gpsScore: 1.90, catatan: 'Pencapaian terbaik GPS Tahun 2026', isManual: false },
];

export function generateSafeId(prefix = 'rec'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'rec';
  const rand = Math.random().toString(36).substring(2, 10);
  return `${cleanPrefix}_${Date.now().toString(36)}_${rand}`;
}

export function getCategoryLabel(category: UnitCategory): string {
  return UNIT_FOLDERS.find((f) => f.id === category)?.label ?? category;
}
