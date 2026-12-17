export type SchoolYear = 2026 | 2027;

export type UnitCategory =
  | 'badan_beruniform'
  | 'kelab_persatuan'
  | 'sukan_permainan'
  | 'rumah_sukan';

export type MainMenuSection =
  | 'dashboard'
  | 'struktur_organisasi'
  | 'senarai_unit'
  | 'pencapaian'
  | 'pajsk'
  | 'pekeliling'
  | 'akses_guru';

export type UnitSubTab =
  | 'perlembagaan'
  | 'minit_mesyuarat'
  | 'ajk'
  | 'perancangan'
  | 'murid_kehadiran'
  | 'analisis_kehadiran'
  | 'pencapaian'
  | 'opr';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'guru';
}

export interface StaffMember {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  status: 'active' | 'revoked';
  addedBy: string;
}

export interface AccessRequest {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  jawatan: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface KokurikulumUnit {
  id: string;
  schoolId: 'smk-mergong';
  name: string;
  category: UnitCategory;
  order: number;
  hasPerlembagaan: boolean;
  authorUid: string;
}

export interface UnitConstitution {
  id: string;
  schoolId: 'smk-mergong';
  unitId: string;
  year: SchoolYear;
  namaUnit: string;
  matlamat: string;
  keahlian: string;
  jawatankuasa: string;
  kewangan: string;
  peraturan: string;
  pindaan: string;
  authorUid: string;
}

export interface UnitMeeting {
  id: string;
  schoolId: 'smk-mergong';
  unitId: string;
  year: SchoolYear;
  bilangan: string;
  tajuk: string;
  tarikh: string;
  masa: string;
  tempat: string;
  kehadiranGuru: string;
  kehadiranMurid: string;
  perutusan: string;
  perkaraBerbangkit: string;
  laporanAktiviti: string;
  halLain: string;
  penangguhan: string;
  disediakanOleh: string;
  disemakOleh: string;
  authorUid: string;
}

export interface UnitCommittee {
  id: string;
  schoolId: 'smk-mergong';
  unitId: string;
  year: SchoolYear;
  jawatan: string;
  nama: string;
  kelas: string;
  kategori: 'guru' | 'murid';
  order: number;
  authorUid: string;
}

export interface UnitPlan {
  id: string;
  schoolId: 'smk-mergong';
  unitId: string;
  year: SchoolYear;
  bulan: string;
  minggu: string;
  aktiviti: string;
  objektif: string;
  sasaran: string;
  guruBertanggungjawab: string;
  status: 'Dirancang' | 'Sedang Jalan' | 'Selesai';
  authorUid: string;
}

export interface UnitStudent {
  id: string;
  schoolId: 'smk-mergong';
  unitId: string;
  year: SchoolYear;
  nama: string;
  kelas: string;
  noKp: string;
  jantina: 'L' | 'P';
  attendance: Record<string, boolean>;
  authorUid: string;
}

export interface UnitOpr {
  id: string;
  schoolId: 'smk-mergong';
  unitId: string;
  year: SchoolYear;
  bilangan: string;
  tajuk: string;
  tarikh: string;
  masa: string;
  tempat: string;
  kehadiranLelaki: number;
  kehadiranPerempuan: number;
  jumlahAhli: number;
  objektif: string;
  aktiviti: string;
  kekuatan: string;
  penambahbaikan: string;
  guruPelapor: string;
  imageUrl: string;
  authorUid: string;
}

export type AchievementLevel =
  | 'Sekolah'
  | 'Daerah'
  | 'Negeri'
  | 'Kebangsaan'
  | 'Antarabangsa';

export type AchievementResult =
  | 'Johan'
  | 'Naib Johan'
  | 'Ketiga'
  | 'Saguhati'
  | 'Penyertaan';

export interface Achievement {
  id: string;
  schoolId: 'smk-mergong';
  unitId: string;
  unitName: string;
  category: UnitCategory;
  year: SchoolYear;
  namaMurid: string;
  kelas: string;
  namaProgram: string;
  tarikh: string;
  peringkat: AchievementLevel;
  pencapaian: AchievementResult;
  catatan: string;
  authorUid: string;
}

export interface OrgMember {
  id: string;
  schoolId: 'smk-mergong';
  year: SchoolYear;
  nama: string;
  jawatan: string;
  bahagian: 'Pentadbiran' | 'Penyelaras' | 'Setiausaha' | 'AJK';
  order: number;
  slotKey?: string;
  photoUrl?: string;
  authorUid: string;
}

export interface PajskRecord {
  id: string;
  schoolId: 'smk-mergong';
  year: SchoolYear;
  namaMurid: string;
  kelas: string;
  unitBeruniform: string;
  kelabPersatuan: string;
  sukanPermainan: string;
  jawatan: string;
  kehadiranPeratus: number;
  peringkat: AchievementLevel;
  pencapaian: AchievementResult;
  skorMarkah: number;
  gred: 'A' | 'B' | 'C' | 'D' | 'E';
  catatan: string;
  authorUid: string;
}

export type PajskYear = 2023 | 2024 | 2025 | 2026 | 2027;

export type PajskCategory =
  | 'gps_keseluruhan'
  | 'gps_badan_beruniform'
  | 'gps_sukan_permainan'
  | 'gps_kelab_persatuan';

export interface PajskMaterial {
  id: string;
  schoolId: 'smk-mergong';
  year: PajskYear;
  category: PajskCategory;
  tajuk: string;
  nilaiGps: string;
  catatan: string;
  fileName: string;
  fileMimeType: string;
  fileData: string;
  externalUrl: string;
  authorUid: string;
}

export interface PajskGpsTrend {
  id: string;
  schoolId: 'smk-mergong';
  year: number;
  gpsScore: number;
  catatan: string;
  isManual: boolean;
  authorUid: string;
}

export interface Circular {
  id: string;
  schoolId: 'smk-mergong';
  year: SchoolYear;
  noRujukan: string;
  tajuk: string;
  tarikh: string;
  kategori: 'SPI KPM' | 'Pekeliling JPN' | 'Surat Siaran Sekolah' | 'Garis Panduan';
  ringkasan: string;
  pautan: string;
  fileName?: string;
  fileMimeType?: string;
  fileData?: string;
  authorUid: string;
}
