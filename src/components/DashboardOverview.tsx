import {
  Folder,
  Users,
  Trophy,
  Award,
  FileText,
  ArrowRight,
  ClipboardList,
} from 'lucide-react';
import {
  SCHOOL_ADDRESS,
  SCHOOL_FULL_NAME,
  SCHOOL_MOTTO,
  SCHOOL_PHONE,
  UNIT_FOLDERS,
  UNIT_FOLDER_THEMES,
} from '../constants/kokurikulumData';
import { SchoolCrest } from './SchoolCrest';
import type {
  Achievement,
  Circular,
  KokurikulumUnit,
  MainMenuSection,
  PajskMaterial,
  SchoolYear,
  UnitOpr,
} from '../types';

interface DashboardOverviewProps {
  year: SchoolYear;
  units: KokurikulumUnit[];
  achievements: Achievement[];
  pajskMaterials: PajskMaterial[];
  oprs: UnitOpr[];
  circulars: Circular[];
  onNavigate: (section: MainMenuSection) => void;
  onSelectUnit: (unit: KokurikulumUnit) => void;
}

export function DashboardOverview({
  year,
  units,
  achievements,
  pajskMaterials,
  oprs,
  circulars,
  onNavigate,
  onSelectUnit,
}: DashboardOverviewProps) {
  const yearAchievements = achievements.filter((a) => a.year === year);
  const yearOprs = oprs.filter((o) => o.year === year);

  return (
    <div className="space-y-8">
      {/* Institutional Crest Hero Banner with School Photo Background & Dark Blue Crest Backing */}
      <div className="relative rounded-xl overflow-hidden border border-slate-300 shadow-md text-white">
        <img
          src="/assets/aistudio/background_db_71ea202f.jpeg"
          alt="Pemandangan udara kawasan SMK Mergong"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-slate-950/60 via-slate-900/38 to-slate-900/10"
        />
        <div className="relative z-10 h-1.5 w-full grid grid-cols-3">
          <div className="bg-[#C8102E]" />
          <div className="bg-[#F5C400]" />
          <div className="bg-[#1D4ED8]" />
        </div>
        <div className="relative z-10 p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 max-w-2xl">
            <div className="bg-[#082B66] p-3 rounded-2xl border-2 border-[#F5C400] shadow-lg shrink-0 w-fit">
              <SchoolCrest className="w-20 h-20 shrink-0 border-2 border-[#F5C400]" />
            </div>
            <div className="space-y-1.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.88)]">
              <p className="text-xs font-semibold text-[#F5C400] tracking-wide">
                {SCHOOL_MOTTO}
              </p>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
                Unit Kokurikulum {SCHOOL_FULL_NAME}
              </h2>
              <p className="text-sm text-white font-medium">
                {SCHOOL_ADDRESS} · Tel: <span className="font-mono tabular-nums">{SCHOOL_PHONE}</span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('senarai_unit')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F5C400] text-[#082B66] text-sm font-semibold rounded-lg hover:bg-[#e5b700] transition-colors shadow-sm cursor-pointer"
            >
              <Folder className="w-4 h-4" />
              <span>Buka Senarai Unit</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('struktur_organisasi')}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/60 bg-slate-900/35 backdrop-blur-xs text-white text-sm font-medium rounded-lg hover:bg-slate-900/55 transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>Struktur Organisasi</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-purple-100/95 via-violet-100/90 to-fuchsia-100/80 border border-purple-300 border-t-4 border-t-purple-500 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-purple-950 text-xs font-medium">
            <span>Unit Kokurikulum</span>
            <div className="w-7 h-7 rounded-lg bg-purple-600 text-white flex items-center justify-center shrink-0">
              <Folder className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold text-purple-950 font-mono tabular-nums mt-2">
            {units.length}
          </p>
          <p className="text-xs text-purple-900/85 mt-1">Merangkumi 4 folder utama</p>
        </div>

        <div className="bg-gradient-to-br from-rose-100/95 via-red-100/90 to-rose-200/80 border border-red-300 border-t-4 border-t-[#C8102E] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-red-900 text-xs font-medium">
            <span>Rekod OPR (Tahun {year})</span>
            <div className="w-7 h-7 rounded-lg bg-[#C8102E] text-white flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold text-[#991B1B] font-mono tabular-nums mt-2">
            {yearOprs.length}
          </p>
          <p className="text-xs text-red-800/85 mt-1">Laporan perjumpaan mingguan</p>
        </div>

        <div className="bg-gradient-to-br from-slate-200/90 via-slate-100/95 to-zinc-200/85 border border-slate-300 border-t-4 border-t-slate-600 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-800 text-xs font-medium">
            <span>Pencapaian (Tahun {year})</span>
            <div className="w-7 h-7 rounded-lg bg-slate-600 text-white flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {yearAchievements.length}
          </p>
          <p className="text-xs text-slate-700 mt-1">Penyertaan &amp; anugerah murid</p>
        </div>

        <div className="bg-gradient-to-br from-emerald-100/95 via-green-100/90 to-teal-100/85 border border-emerald-300 border-t-4 border-t-emerald-600 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-emerald-950 text-xs font-medium">
            <span>Bahan PAJSK (2023–2027)</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold text-emerald-950 font-mono tabular-nums mt-2">
            {pajskMaterials.length}
          </p>
          <p className="text-xs text-emerald-900/85 mt-1">
            {circulars.length} pekeliling / SPI berdaftar
          </p>
        </div>
      </div>

      {/* 4 Folders Quick Access */}
      <section className="space-y-4">
        <div className="flex items-center justify-between bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl px-5 py-3.5">
          <h3 className="text-base font-semibold text-slate-900">
            Empat Folder Unit Kokurikulum
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('senarai_unit')}
            className="text-xs font-semibold text-[#0B3B8C] hover:underline cursor-pointer"
          >
            Urus Semua Unit →
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {UNIT_FOLDERS.map((folder) => {
            const folderUnits = units.filter((u) => u.category === folder.id);
            const theme = UNIT_FOLDER_THEMES[folder.id];
            return (
              <div
                key={folder.id}
                className={`border rounded-xl p-5 space-y-4 shadow-xs ${theme.boxBg} ${theme.topBar}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${theme.iconBg}`}>
                      <Folder className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className={`text-base font-bold ${theme.titleText}`}>
                        {folder.code}) {folder.label}
                      </h4>
                      <p className={`text-xs mt-0.5 ${theme.descText}`}>
                        {folder.description}
                      </p>
                    </div>
                  </div>
                  <span className={`font-mono text-xs font-semibold tabular-nums shrink-0 px-2.5 py-1 rounded-md border ${theme.countBadge}`}>
                    {folderUnits.length} unit
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {folderUnits.slice(0, 6).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => onSelectUnit(u)}
                      className={`px-2.5 py-1 text-xs font-medium border rounded-md transition-colors cursor-pointer ${theme.unitChip}`}
                    >
                      {u.name}
                    </button>
                  ))}
                  {folderUnits.length > 6 && (
                    <button
                      type="button"
                      onClick={() => onNavigate('senarai_unit')}
                      className={`px-2.5 py-1 text-xs font-bold hover:underline cursor-pointer ${theme.titleText}`}
                    >
                      +{folderUnits.length - 6} lagi
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Pencapaian & Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Pencapaian Murid Terkini (Tahun {year})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('pencapaian')}
              className="text-xs font-semibold text-[#0B3B8C] hover:underline cursor-pointer"
            >
              Lihat Semua
            </button>
          </div>
          {yearAchievements.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              Tiada rekod pencapaian bagi Tahun {year} lagi. Klik &ldquo;Penyertaan &amp; Pencapaian&rdquo; untuk mula merekod.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {yearAchievements.slice(0, 5).map((a) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {a.namaProgram}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {a.namaMurid} · {a.unitName} · {a.peringkat}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#C8102E] shrink-0">
                    {a.pencapaian}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="relative rounded-xl overflow-hidden border border-amber-300/80 shadow-sm bg-gradient-to-br from-rose-100/90 via-amber-100/85 to-sky-100/90">
          <div className="h-1.5 w-full grid grid-cols-3">
            <div className="bg-[#C8102E]" />
            <div className="bg-[#F5C400]" />
            <div className="bg-[#0B3B8C]" />
          </div>
          <div className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#082B66] border-b border-amber-300/60 pb-3">
              Akses Pantas Menu Utama
            </h3>
            {(
              [
                {
                  id: 'struktur_organisasi',
                  label: '1. Struktur Organisasi',
                  desc: 'Carta jawatankuasa induk kokurikulum sekolah',
                  icon: Users,
                  badgeClass: 'bg-[#0B3B8C] text-white',
                },
                {
                  id: 'senarai_unit',
                  label: '2. Senarai Unit Kokurikulum',
                  desc: '4 folder unit, fail unit, minit & OPR masa nyata',
                  icon: Folder,
                  badgeClass: 'bg-[#F5C400] text-[#082B66]',
                },
                {
                  id: 'pencapaian',
                  label: '3. Penyertaan & Pencapaian Murid',
                  desc: 'Rekod pertandingan sekolah hingga antarabangsa',
                  icon: Trophy,
                  badgeClass: 'bg-[#C8102E] text-white',
                },
                {
                  id: 'pajsk',
                  label: '4. PAJSK',
                  desc: 'Pencapaian GPS Kokurikulum Tahun 2023 hingga 2027',
                  icon: Award,
                  badgeClass: 'bg-[#0B3B8C] text-white',
                },
                {
                  id: 'pekeliling',
                  label: '5. Pekeliling / SPI',
                  desc: 'Rujukan Surat Pekeliling Ikhtisas & surat siaran',
                  icon: FileText,
                  badgeClass: 'bg-[#C8102E] text-white',
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-lg bg-white/90 hover:bg-white border border-white/80 hover:border-[#0B3B8C] text-left transition-colors shadow-2xs cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-2xs ${item.badgeClass}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                      <p className="text-xs text-slate-600 truncate">{item.desc}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#0B3B8C] shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
