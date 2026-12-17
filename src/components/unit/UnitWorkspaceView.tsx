import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Users,
  CalendarDays,
  UserCheck,
  BarChart3,
  Trophy,
  ClipboardList,
  Plus,
  Pencil,
  Trash2,
  Save,
  Printer,
  Check,
  Eye,
  Download,
} from 'lucide-react';
import {
  ATTENDANCE_SESSIONS,
  SCHOOL_ADDRESS,
  SCHOOL_FULL_NAME,
  getCategoryLabel,
} from '../../constants/kokurikulumData';
import type {
  Achievement,
  KokurikulumUnit,
  SchoolYear,
  UnitCommittee,
  UnitConstitution,
  UnitMeeting,
  UnitOpr,
  UnitPlan,
  UnitStudent,
  UnitSubTab,
} from '../../types';
import { MinitMesyuaratLiveEditor } from './MinitMesyuaratLiveEditor';
import { OprLiveEditor } from './OprLiveEditor';
import { PencapaianView } from '../PencapaianView';
import { PdfPreviewModal, type PdfPreviewSource } from '../PdfPreviewModal';
import {
  buildAjkPdf,
  buildAnalitikPdf,
  buildAttendancePdf,
  buildPerlembagaanPdf,
  buildPlansPdf,
  pdfDocToBytes,
  safeFileSlug,
} from '../../utils/pdfGenerator';

interface UnitWorkspaceViewProps {
  unit: KokurikulumUnit;
  year: SchoolYear;
  constitutions: UnitConstitution[];
  meetings: UnitMeeting[];
  committees: UnitCommittee[];
  plans: UnitPlan[];
  students: UnitStudent[];
  oprs: UnitOpr[];
  achievements: Achievement[];
  canEdit: boolean;
  onBack: () => void;
  onRenameUnit: (unit: KokurikulumUnit, newName: string) => Promise<void>;
  onSaveConstitution: (
    unit: KokurikulumUnit,
    data: Omit<UnitConstitution, 'id' | 'schoolId' | 'unitId' | 'year' | 'authorUid'>,
    isNew: boolean
  ) => Promise<void>;
  onSaveMeeting: (
    unit: KokurikulumUnit,
    meeting: Omit<UnitMeeting, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<string>;
  onDeleteMeeting: (id: string) => Promise<void>;
  onSaveCommittee: (
    unit: KokurikulumUnit,
    member: Omit<UnitCommittee, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteCommittee: (id: string) => Promise<void>;
  onSavePlan: (
    unit: KokurikulumUnit,
    plan: Omit<UnitPlan, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<void>;
  onDeletePlan: (id: string) => Promise<void>;
  onSaveStudent: (
    unit: KokurikulumUnit,
    student: Omit<UnitStudent, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onSaveOpr: (
    unit: KokurikulumUnit,
    opr: Omit<UnitOpr, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<string>;
  onDeleteOpr: (id: string) => Promise<void>;
  onSaveAchievement: (
    unit: KokurikulumUnit,
    achievement: Omit<Achievement, 'schoolId' | 'authorUid'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteAchievement: (id: string) => Promise<void>;
}

export function UnitWorkspaceView({
  unit,
  year,
  constitutions,
  meetings,
  committees,
  plans,
  students,
  oprs,
  achievements,
  canEdit,
  onBack,
  onRenameUnit,
  onSaveConstitution,
  onSaveMeeting,
  onDeleteMeeting,
  onSaveCommittee,
  onDeleteCommittee,
  onSavePlan,
  onDeletePlan,
  onSaveStudent,
  onDeleteStudent,
  onSaveOpr,
  onDeleteOpr,
  onSaveAchievement,
  onDeleteAchievement,
}: UnitWorkspaceViewProps) {
  const allowPerlembagaan = unit.category !== 'rumah_sukan';

  const tabs: { id: UnitSubTab; label: string; icon: typeof BookOpen }[] = useMemo(() => {
    const base: { id: UnitSubTab; label: string; icon: typeof BookOpen }[] = [
      { id: 'minit_mesyuarat', label: 'Minit Mesyuarat', icon: FileText },
      { id: 'ajk', label: 'Ahli Jawatankuasa', icon: Users },
      { id: 'perancangan', label: 'Perancangan Tahunan', icon: CalendarDays },
      { id: 'murid_kehadiran', label: 'Senarai Murid & Kehadiran', icon: UserCheck },
      { id: 'analisis_kehadiran', label: 'Analisis Kehadiran', icon: BarChart3 },
      { id: 'pencapaian', label: 'Penyertaan & Pencapaian', icon: Trophy },
      { id: 'opr', label: 'Rekod Mingguan (OPR)', icon: ClipboardList },
    ];
    if (allowPerlembagaan) {
      return [
        { id: 'perlembagaan', label: 'Perlembagaan', icon: BookOpen },
        ...base,
      ];
    }
    return base;
  }, [allowPerlembagaan]);

  const [activeTab, setActiveTab] = useState<UnitSubTab>(
    allowPerlembagaan ? 'perlembagaan' : 'minit_mesyuarat'
  );

  // Unit inline rename
  const [renaming, setRenaming] = useState(false);
  const [unitNameDraft, setUnitNameDraft] = useState(unit.name);

  const commitRename = async () => {
    if (unitNameDraft.trim() && unitNameDraft.trim() !== unit.name) {
      await onRenameUnit(unit, unitNameDraft.trim());
    }
    setRenaming(false);
  };

  // --- 1. Perlembagaan state ---
  const existingConst = constitutions.find(
    (c) => c.unitId === unit.id && c.year === year
  );
  const [constDraft, setConstDraft] = useState({
    namaUnit: existingConst?.namaUnit ?? unit.name,
    matlamat:
      existingConst?.matlamat ??
      `Memupuk disiplin, kepimpinan, kemahiran dan semangat kerjasama dalam kalangan ahli ${unit.name} SMK Mergong.`,
    keahlian:
      existingConst?.keahlian ??
      'Terbuka kepada semua murid Tingkatan 1 hingga Tingkatan 5 (serta murid PPKI bagi unit berkaitan) yang berdaftar di SMK Mergong.',
    jawatankuasa:
      existingConst?.jawatankuasa ??
      'Terdiri daripada Guru Penasihat yang dilantik oleh Pengetua serta AJK Murid: Pengerusi, Naib Pengerusi, Setiausaha, Penolong Setiausaha, Bendahari dan AJK Tingkatan.',
    kewangan:
      existingConst?.kewangan ??
      'Segala kutipan yuran atau sumbangan (jika ada) hendaklah mendapat kelulusan pihak pentadbiran sekolah dan direkodkan oleh Bendahari.',
    peraturan:
      existingConst?.peraturan ??
      'Ahli wajib menghadiri sekurang-kurangnya 12 kali perjumpaan setahun, memakai pakaian unit yang ditetapkan, dan menjaga keselamatan diri serta harta benda sekolah.',
    pindaan:
      existingConst?.pindaan ??
      'Sebarang pindaan perlembagaan hendaklah dibentangkan dalam Mesyuarat Agung unit dan disahkan oleh Penolong Kanan Kokurikulum.',
  });
  const [savingConst, setSavingConst] = useState(false);
  const [constSaved, setConstSaved] = useState(false);

  const handleSaveConstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConst(true);
    try {
      await onSaveConstitution(unit, constDraft, !existingConst);
      setConstSaved(true);
      setTimeout(() => setConstSaved(false), 2500);
    } finally {
      setSavingConst(false);
    }
  };

  // --- 3. AJK state ---
  const unitAjk = useMemo(
    () =>
      committees
        .filter((c) => c.unitId === unit.id && c.year === year)
        .sort((a, b) => a.order - b.order),
    [committees, unit.id, year]
  );
  const [ajkFormOpen, setAjkFormOpen] = useState(false);
  const [editingAjk, setEditingAjk] = useState<UnitCommittee | null>(null);
  const [ajkJawatan, setAjkJawatan] = useState('');
  const [ajkNama, setAjkNama] = useState('');
  const [ajkKelas, setAjkKelas] = useState('');
  const [ajkKategori, setAjkKategori] = useState<'guru' | 'murid'>('murid');
  const [ajkOrder, setAjkOrder] = useState(1);

  const openNewAjk = (kat: 'guru' | 'murid') => {
    setEditingAjk(null);
    setAjkKategori(kat);
    setAjkJawatan(kat === 'guru' ? 'Guru Penasihat' : 'Pengerusi');
    setAjkNama('');
    setAjkKelas(kat === 'guru' ? 'Guru SMK Mergong' : '');
    setAjkOrder(unitAjk.length + 1);
    setAjkFormOpen(true);
  };

  const openEditAjk = (m: UnitCommittee) => {
    setEditingAjk(m);
    setAjkKategori(m.kategori);
    setAjkJawatan(m.jawatan);
    setAjkNama(m.nama);
    setAjkKelas(m.kelas);
    setAjkOrder(m.order);
    setAjkFormOpen(true);
  };

  const submitAjk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ajkNama.trim() || !ajkJawatan.trim()) return;
    await onSaveCommittee(
      unit,
      {
        id: editingAjk?.id ?? '',
        unitId: unit.id,
        year,
        jawatan: ajkJawatan.trim(),
        nama: ajkNama.trim(),
        kelas: ajkKelas.trim(),
        kategori: ajkKategori,
        order: Number(ajkOrder) || 1,
      },
      !editingAjk
    );
    setAjkFormOpen(false);
  };

  // --- 4. Perancangan Tahunan state ---
  const unitPlans = useMemo(
    () => plans.filter((p) => p.unitId === unit.id && p.year === year),
    [plans, unit.id, year]
  );
  const [planFormOpen, setPlanFormOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<UnitPlan | null>(null);
  const [planBulan, setPlanBulan] = useState('Februari');
  const [planMinggu, setPlanMinggu] = useState('Minggu 2');
  const [planAktiviti, setPlanAktiviti] = useState('');
  const [planObjektif, setPlanObjektif] = useState('');
  const [planSasaran, setPlanSasaran] = useState('Semua ahli unit');
  const [planGuru, setPlanGuru] = useState('Semua Guru Penasihat');
  const [planStatus, setPlanStatus] = useState<UnitPlan['status']>('Dirancang');

  const openNewPlan = () => {
    setEditingPlan(null);
    setPlanBulan('Mac');
    setPlanMinggu('Minggu 1');
    setPlanAktiviti('');
    setPlanObjektif('');
    setPlanSasaran('Semua ahli unit');
    setPlanGuru('Semua Guru Penasihat');
    setPlanStatus('Dirancang');
    setPlanFormOpen(true);
  };

  const openEditPlan = (p: UnitPlan) => {
    setEditingPlan(p);
    setPlanBulan(p.bulan);
    setPlanMinggu(p.minggu);
    setPlanAktiviti(p.aktiviti);
    setPlanObjektif(p.objektif);
    setPlanSasaran(p.sasaran);
    setPlanGuru(p.guruBertanggungjawab);
    setPlanStatus(p.status);
    setPlanFormOpen(true);
  };

  const submitPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planAktiviti.trim()) return;
    await onSavePlan(
      unit,
      {
        id: editingPlan?.id ?? '',
        unitId: unit.id,
        year,
        bulan: planBulan.trim(),
        minggu: planMinggu.trim(),
        aktiviti: planAktiviti.trim(),
        objektif: planObjektif.trim(),
        sasaran: planSasaran.trim(),
        guruBertanggungjawab: planGuru.trim(),
        status: planStatus,
      },
      !editingPlan
    );
    setPlanFormOpen(false);
  };

  // --- 5 & 6. Murid mengikut kelas & Kehadiran + Analisis ---
  const unitStudents = useMemo(
    () =>
      students
        .filter((s) => s.unitId === unit.id && s.year === year)
        .sort((a, b) => a.kelas.localeCompare(b.kelas) || a.nama.localeCompare(b.nama)),
    [students, unit.id, year]
  );

  const uniqueClasses = useMemo(() => {
    const set = new Set(unitStudents.map((s) => s.kelas));
    return Array.from(set).sort();
  }, [unitStudents]);

  const [classFilter, setClassFilter] = useState<string>('semua');
  const [studentFormOpen, setStudentFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<UnitStudent | null>(null);
  const [stuNama, setStuNama] = useState('');
  const [stuKelas, setStuKelas] = useState('');
  const [stuNoKp, setStuNoKp] = useState('');
  const [stuJantina, setStuJantina] = useState<'L' | 'P'>('L');

  const filteredStudents = useMemo(
    () =>
      unitStudents.filter((s) =>
        classFilter === 'semua' ? true : s.kelas === classFilter
      ),
    [unitStudents, classFilter]
  );

  const openNewStudent = () => {
    setEditingStudent(null);
    setStuNama('');
    setStuKelas(classFilter !== 'semua' ? classFilter : '');
    setStuNoKp('');
    setStuJantina('L');
    setStudentFormOpen(true);
  };

  const openEditStudent = (s: UnitStudent) => {
    setEditingStudent(s);
    setStuNama(s.nama);
    setStuKelas(s.kelas);
    setStuNoKp(s.noKp);
    setStuJantina(s.jantina);
    setStudentFormOpen(true);
  };

  const submitStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuNama.trim() || !stuKelas.trim()) return;
    await onSaveStudent(
      unit,
      {
        id: editingStudent?.id ?? '',
        unitId: unit.id,
        year,
        nama: stuNama.trim(),
        kelas: stuKelas.trim(),
        noKp: stuNoKp.trim(),
        jantina: stuJantina,
        attendance: editingStudent?.attendance ?? {},
      },
      !editingStudent
    );
    setStudentFormOpen(false);
  };

  const toggleAttendance = async (student: UnitStudent, sessionKey: string) => {
    const updatedMap = {
      ...(student.attendance || {}),
      [sessionKey]: !student.attendance?.[sessionKey],
    };
    await onSaveStudent(
      unit,
      {
        id: student.id,
        unitId: unit.id,
        year,
        nama: student.nama,
        kelas: student.kelas,
        noKp: student.noKp,
        jantina: student.jantina,
        attendance: updatedMap,
      },
      false
    );
  };

  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<PdfPreviewSource | null>(null);

  const exportPdf = async (
    kind: 'perlembagaan' | 'ajk' | 'perancangan' | 'kehadiran' | 'analitik',
    mode: 'preview' | 'download'
  ) => {
    setPdfBusy(true);
    try {
      let doc;
      let title = '';
      let fileName = '';
      const slug = safeFileSlug(unit.name);

      if (kind === 'perlembagaan') {
        doc = await buildPerlembagaanPdf(unit, year, constDraft);
        title = `Perlembagaan ${unit.name}`;
        fileName = `perlembagaan_${slug}_${year}.pdf`;
      } else if (kind === 'ajk') {
        doc = await buildAjkPdf(unit, year, unitAjk);
        title = `Ahli Jawatankuasa ${unit.name}`;
        fileName = `ajk_${slug}_${year}.pdf`;
      } else if (kind === 'perancangan') {
        doc = await buildPlansPdf(unit, year, unitPlans);
        title = `Perancangan & Takwim ${unit.name}`;
        fileName = `takwim_${slug}_${year}.pdf`;
      } else if (kind === 'kehadiran') {
        doc = await buildAttendancePdf(unit, year, filteredStudents);
        title = `Rekod Kehadiran ${unit.name}`;
        fileName = `kehadiran_${slug}_${year}.pdf`;
      } else {
        doc = await buildAnalitikPdf(unit, year, unitStudents);
        title = `Analitik Penglibatan ${unit.name}`;
        fileName = `analitik_${slug}_${year}.pdf`;
      }

      if (mode === 'preview') {
        setPdfPreview({
          title,
          subtitle: `Tahun ${year}`,
          fileName,
          source: pdfDocToBytes(doc),
        });
      } else {
        doc.save(fileName);
      }
    } finally {
      setPdfBusy(false);
    }
  };

  // Attendance Analytics
  const attendanceStats = useMemo(() => {
    const totalStudents = unitStudents.length;
    const activeSessions = ATTENDANCE_SESSIONS.filter((sess) =>
      unitStudents.some((s) => s.attendance?.[sess] === true)
    );
    const sessionCount = activeSessions.length;

    const perSession = ATTENDANCE_SESSIONS.map((sess) => {
      const present = unitStudents.filter((s) => s.attendance?.[sess] === true).length;
      const pct = totalStudents > 0 ? Math.round((present / totalStudents) * 100) : 0;
      return { session: sess, present, total: totalStudents, pct };
    });

    const perClass = uniqueClasses.map((cls) => {
      const clsStudents = unitStudents.filter((s) => s.kelas === cls);
      const possible = clsStudents.length * Math.max(1, sessionCount);
      const attended = clsStudents.reduce((acc, s) => {
        const count = activeSessions.filter((sess) => s.attendance?.[sess]).length;
        return acc + count;
      }, 0);
      const pct =
        sessionCount > 0 && possible > 0 ? Math.round((attended / possible) * 100) : 0;
      return {
        kelas: cls,
        bilMurid: clsStudents.length,
        attended,
        possible,
        pct,
      };
    });

    const overallPossible = totalStudents * Math.max(1, sessionCount);
    const overallAttended = unitStudents.reduce(
      (acc, s) =>
        acc + activeSessions.filter((sess) => s.attendance?.[sess]).length,
      0
    );
    const overallPct =
      sessionCount > 0 && overallPossible > 0
        ? Math.round((overallAttended / overallPossible) * 100)
        : 0;

    return {
      totalStudents,
      sessionCount,
      overallPct,
      perSession,
      perClass,
    };
  }, [unitStudents, uniqueClasses]);

  return (
    <div className="space-y-6">
      {/* Unit Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </button>
          <div>
            <p className="text-xs text-slate-500">
              {getCategoryLabel(unit.category)} · Tahun {year}
            </p>
            {canEdit && renaming ? (
              <div className="flex items-center gap-1.5 mt-1">
                <input
                  type="text"
                  autoFocus
                  maxLength={120}
                  value={unitNameDraft}
                  onChange={(e) => setUnitNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void commitRename();
                    if (e.key === 'Escape') setRenaming(false);
                  }}
                  className="px-2.5 py-1 text-base font-semibold border border-teal-600 rounded"
                />
                <button
                  type="button"
                  onClick={() => void commitRename()}
                  className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-semibold text-slate-900">{unit.name}</h2>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setUnitNameDraft(unit.name);
                      setRenaming(true);
                    }}
                    title="Edit Nama Unit"
                    className="p-1 text-slate-400 hover:text-slate-800 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="text-xs text-slate-500 font-mono tabular-nums">
          {unitStudents.length} murid · {meetings.filter((m) => m.unitId === unit.id && m.year === year).length} minit ·{' '}
          {oprs.filter((o) => o.unitId === unit.id && o.year === year).length} OPR
        </div>
      </div>

      {/* Sub-Folder Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-100 rounded-xl no-print">
        {tabs.map((tab, index) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>
                {index + 1}. {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Perlembagaan (Only for BB, KP, SP) */}
      {activeTab === 'perlembagaan' && allowPerlembagaan && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {canEdit && (
          <form
            onSubmit={handleSaveConstitution}
            className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4 no-print"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                Perlembagaan Unit ({year})
              </h3>
              <div className="flex items-center gap-2">
                {constSaved && (
                  <span className="text-xs text-emerald-700 font-medium">
                    Disimpan
                  </span>
                )}
                <button
                  type="submit"
                  disabled={savingConst}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingConst ? 'Menyimpan...' : 'Simpan Perlembagaan'}</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fasal 1: Nama Rasmi Unit
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={constDraft.namaUnit}
                onChange={(e) =>
                  setConstDraft({ ...constDraft, namaUnit: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fasal 2: Matlamat & Tujuan Penubuhan
              </label>
              <textarea
                rows={3}
                maxLength={4000}
                value={constDraft.matlamat}
                onChange={(e) =>
                  setConstDraft({ ...constDraft, matlamat: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fasal 3: Keahlian
              </label>
              <textarea
                rows={2}
                maxLength={4000}
                value={constDraft.keahlian}
                onChange={(e) =>
                  setConstDraft({ ...constDraft, keahlian: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fasal 4: Jawatankuasa
              </label>
              <textarea
                rows={2}
                maxLength={4000}
                value={constDraft.jawatankuasa}
                onChange={(e) =>
                  setConstDraft({ ...constDraft, jawatankuasa: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fasal 5: Kewangan & Sumber Dana
              </label>
              <textarea
                rows={2}
                maxLength={4000}
                value={constDraft.kewangan}
                onChange={(e) =>
                  setConstDraft({ ...constDraft, kewangan: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fasal 6: Peraturan & Kehadiran
              </label>
              <textarea
                rows={2}
                maxLength={4000}
                value={constDraft.peraturan}
                onChange={(e) =>
                  setConstDraft({ ...constDraft, peraturan: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fasal 7: Pindaan Perlembagaan
              </label>
              <textarea
                rows={2}
                maxLength={4000}
                value={constDraft.pindaan}
                onChange={(e) =>
                  setConstDraft({ ...constDraft, pindaan: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </form>
          )}

          {/* Printable Preview */}
          <div className={canEdit ? 'xl:col-span-6 print-area' : 'xl:col-span-12 print-area'}>
            <div className="bg-white border border-slate-300 rounded-xl p-8 space-y-5">
              <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4">
                <div>
                  <h4 className="text-base font-bold uppercase text-[#082B66]">
                    PERLEMBAGAAN {constDraft.namaUnit}
                  </h4>
                  <p className="text-xs text-slate-600">
                    {SCHOOL_FULL_NAME} · {SCHOOL_ADDRESS} · Tahun {year}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 no-print">
                  <button
                    type="button"
                    disabled={pdfBusy}
                    onClick={() => void exportPdf('perlembagaan', 'preview')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-xs font-medium rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#0B3B8C]" />
                    <span>Paparan PDF</span>
                  </button>
                  <button
                    type="button"
                    disabled={pdfBusy}
                    onClick={() => void exportPdf('perlembagaan', 'download')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B3B8C] text-white text-xs font-medium rounded-lg hover:bg-[#082B66] disabled:opacity-60 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Muat Turun PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak</span>
                  </button>
                </div>
              </div>
              <div className="space-y-4 text-sm leading-relaxed text-slate-800">
                <div>
                  <h5 className="font-bold text-slate-900">Fasal 1: Nama & Alamat</h5>
                  <p>{constDraft.namaUnit}, {SCHOOL_FULL_NAME}, {SCHOOL_ADDRESS}.</p>
                </div>
                <div>
                  <h5 className="font-bold text-slate-900">Fasal 2: Matlamat</h5>
                  <p className="whitespace-pre-line">{constDraft.matlamat}</p>
                </div>
                <div>
                  <h5 className="font-bold text-slate-900">Fasal 3: Keahlian</h5>
                  <p className="whitespace-pre-line">{constDraft.keahlian}</p>
                </div>
                <div>
                  <h5 className="font-bold text-slate-900">Fasal 4: Jawatankuasa</h5>
                  <p className="whitespace-pre-line">{constDraft.jawatankuasa}</p>
                </div>
                <div>
                  <h5 className="font-bold text-slate-900">Fasal 5: Kewangan</h5>
                  <p className="whitespace-pre-line">{constDraft.kewangan}</p>
                </div>
                <div>
                  <h5 className="font-bold text-slate-900">Fasal 6: Peraturan</h5>
                  <p className="whitespace-pre-line">{constDraft.peraturan}</p>
                </div>
                <div>
                  <h5 className="font-bold text-slate-900">Fasal 7: Pindaan</h5>
                  <p className="whitespace-pre-line">{constDraft.pindaan}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Minit Mesyuarat (Live Preview) */}
      {activeTab === 'minit_mesyuarat' && (
        <MinitMesyuaratLiveEditor
          unit={unit}
          year={year}
          meetings={meetings}
          canEdit={canEdit}
          onSaveMeeting={(m, isNew) => onSaveMeeting(unit, m, isNew)}
          onDeleteMeeting={onDeleteMeeting}
        />
      )}

      {/* TAB 3: Senarai Ahli Jawatankuasa */}
      {activeTab === 'ajk' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Senarai Ahli Jawatankuasa · {unit.name} ({year})
              </h3>
              <p className="text-xs text-slate-500">
                Pengurusan jawatankuasa guru penasihat dan ahli jawatankuasa murid.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={pdfBusy}
                onClick={() => void exportPdf('ajk', 'preview')}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#0B3B8C]" />
                <span>Paparan PDF</span>
              </button>
              <button
                type="button"
                disabled={pdfBusy}
                onClick={() => void exportPdf('ajk', 'download')}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B3B8C] text-white text-xs font-medium rounded-lg hover:bg-[#082B66] disabled:opacity-60 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Muat Turun PDF</span>
              </button>
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => openNewAjk('guru')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Guru Penasihat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewAjk('murid')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah AJK Murid</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {canEdit && ajkFormOpen && (
            <form
              onSubmit={submitAjk}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <h4 className="text-sm font-semibold text-slate-900">
                {editingAjk ? 'Kemaskini Ahli Jawatankuasa' : 'Tambah Ahli Jawatankuasa'}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={ajkKategori}
                    onChange={(e) =>
                      setAjkKategori(e.target.value as 'guru' | 'murid')
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="guru">Guru Penasihat</option>
                    <option value="murid">AJK Murid</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jawatan
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={ajkJawatan}
                    onChange={(e) => setAjkJawatan(e.target.value)}
                    placeholder="Cth: Pengerusi / Setiausaha"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Penuh
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={ajkNama}
                    onChange={(e) => setAjkNama(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Kelas / Catatan
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={ajkKelas}
                      onChange={(e) => setAjkKelas(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Susunan
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={ajkOrder}
                      onChange={(e) => setAjkOrder(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAjkFormOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  Simpan AJK
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {(['guru', 'murid'] as const).map((kat) => {
              const list = unitAjk.filter((a) => a.kategori === kat);
              return (
                <div
                  key={kat}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                >
                  <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-slate-900">
                      {kat === 'guru' ? 'Guru Penasihat' : 'Jawatankuasa Murid'}
                    </h4>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      {list.length} orang
                    </span>
                  </div>
                  {list.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500 text-center">
                      Belum ada rekod {kat === 'guru' ? 'guru penasihat' : 'AJK murid'}.
                    </p>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 text-xs text-slate-500">
                          <th className="py-2.5 px-4">Jawatan</th>
                          <th className="py-2.5 px-4">Nama</th>
                          <th className="py-2.5 px-4">Kelas / Peranan</th>
                          {canEdit && <th className="py-2.5 px-4 text-right">Tindakan</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {list.map((m) => (
                          <tr key={m.id}>
                            <td className="py-2.5 px-4 font-medium text-teal-800">
                              {m.jawatan}
                            </td>
                            <td className="py-2.5 px-4 text-slate-900">{m.nama}</td>
                            <td className="py-2.5 px-4 text-xs text-slate-500">
                              {m.kelas || '-'}
                            </td>
                            {canEdit && (
                              <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => openEditAjk(m)}
                                  className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void onDeleteCommittee(m.id)}
                                  className="p-1 text-slate-400 hover:text-red-600 ml-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: Perancangan Tahunan */}
      {activeTab === 'perancangan' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Perancangan Tahunan · {unit.name} ({year})
              </h3>
              <p className="text-xs text-slate-500">
                Takwim program, aktiviti mingguan, sasaran dan status pelaksanaan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={pdfBusy}
                onClick={() => void exportPdf('perancangan', 'preview')}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#0B3B8C]" />
                <span>Paparan PDF</span>
              </button>
              <button
                type="button"
                disabled={pdfBusy}
                onClick={() => void exportPdf('perancangan', 'download')}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B3B8C] text-white text-xs font-medium rounded-lg hover:bg-[#082B66] disabled:opacity-60 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Muat Turun PDF</span>
              </button>
              {canEdit && (
                <button
                  type="button"
                  onClick={openNewPlan}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Aktiviti Takwim</span>
                </button>
              )}
            </div>
          </div>

          {canEdit && planFormOpen && (
            <form
              onSubmit={submitPlan}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <h4 className="text-sm font-semibold text-slate-900">
                {editingPlan ? 'Kemaskini Aktiviti Perancangan' : 'Tambah Aktiviti Takwim'}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Bulan
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={planBulan}
                    onChange={(e) => setPlanBulan(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Minggu / Tarikh Cadangan
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={planMinggu}
                    onChange={(e) => setPlanMinggu(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status Pelaksanaan
                  </label>
                  <select
                    value={planStatus}
                    onChange={(e) =>
                      setPlanStatus(e.target.value as UnitPlan['status'])
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Dirancang">Dirancang</option>
                    <option value="Sedang Jalan">Sedang Jalan</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Aktiviti / Program
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={240}
                    value={planAktiviti}
                    onChange={(e) => setPlanAktiviti(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kumpulan Sasaran
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={planSasaran}
                    onChange={(e) => setPlanSasaran(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Objektif Ringkas
                  </label>
                  <input
                    type="text"
                    maxLength={1000}
                    value={planObjektif}
                    onChange={(e) => setPlanObjektif(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Guru Bertanggungjawab
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={planGuru}
                    onChange={(e) => setPlanGuru(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPlanFormOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  Simpan Takwim
                </button>
              </div>
            </form>
          )}

          {unitPlans.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-sm text-slate-500">
                Belum ada aktiviti dirancang dalam Takwim {year} bagi unit {unit.name}.
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={openNewPlan}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Aktiviti Pertama</span>
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4">Bulan / Minggu</th>
                      <th className="py-3 px-4">Aktiviti & Objektif</th>
                      <th className="py-3 px-4">Sasaran</th>
                      <th className="py-3 px-4">Guru</th>
                      <th className="py-3 px-4">Status</th>
                      {canEdit && <th className="py-3 px-4 text-right">Tindakan</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {unitPlans.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-medium text-slate-900">{p.bulan}</p>
                          <p className="text-xs text-slate-500">{p.minggu}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{p.aktiviti}</p>
                          {p.objektif && (
                            <p className="text-xs text-slate-500">{p.objektif}</p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">{p.sasaran}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {p.guruBertanggungjawab}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-xs font-medium ${
                              p.status === 'Selesai'
                                ? 'text-emerald-700'
                                : p.status === 'Sedang Jalan'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        {canEdit && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditPlan(p)}
                              className="p-1.5 text-slate-400 hover:text-slate-800 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeletePlan(p.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 ml-1 cursor-pointer"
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
        </div>
      )}

      {/* TAB 5: Senarai Nama Murid mengikut kelas & Kehadiran */}
      {activeTab === 'murid_kehadiran' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Senarai Murid Mengikut Kelas & Rekod Kehadiran ({year})
              </h3>
              <p className="text-xs text-slate-500">
                {canEdit
                  ? 'Tandakan kotak P1 hingga P12 bagi setiap perjumpaan mingguan murid.'
                  : 'Paparan senarai ahli unit mengikut kelas dan rekod kehadiran P1 hingga P12.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="semua">Semua Kelas ({unitStudents.length})</option>
                {uniqueClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    Kelas {cls} (
                    {unitStudents.filter((s) => s.kelas === cls).length})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={pdfBusy}
                onClick={() => void exportPdf('kehadiran', 'preview')}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#0B3B8C]" />
                <span>Paparan PDF</span>
              </button>
              <button
                type="button"
                disabled={pdfBusy}
                onClick={() => void exportPdf('kehadiran', 'download')}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B3B8C] text-white text-xs font-medium rounded-lg hover:bg-[#082B66] disabled:opacity-60 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Muat Turun PDF</span>
              </button>
              {canEdit && (
                <button
                  type="button"
                  onClick={openNewStudent}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Daftar Murid</span>
                </button>
              )}
            </div>
          </div>

          {canEdit && studentFormOpen && (
            <form
              onSubmit={submitStudent}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <h4 className="text-sm font-semibold text-slate-900">
                {editingStudent ? 'Kemaskini Maklumat Murid' : 'Daftar Ahli Murid Baharu'}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Penuh Murid
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={stuNama}
                    onChange={(e) => setStuNama(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kelas
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={stuKelas}
                    onChange={(e) => setStuKelas(e.target.value)}
                    placeholder="Cth: 3 Bestari"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Jantina
                    </label>
                    <select
                      value={stuJantina}
                      onChange={(e) => setStuJantina(e.target.value as 'L' | 'P')}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="L">Lelaki (L)</option>
                      <option value="P">Perempuan (P)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      No. ID / KP
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      value={stuNoKp}
                      onChange={(e) => setStuNoKp(e.target.value)}
                      placeholder="Pilihan"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStudentFormOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  Simpan Murid
                </button>
              </div>
            </form>
          )}

          {filteredStudents.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-sm text-slate-500">
                Belum ada murid didaftarkan dalam {unit.name} bagi tahun {year}.
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={openNewStudent}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Daftar Murid Pertama</span>
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                      <th className="py-3 px-3 sticky left-0 bg-slate-50 z-10 min-w-[180px]">
                        Nama Murid & Kelas
                      </th>
                      <th className="py-3 px-2 text-center">L/P</th>
                      {ATTENDANCE_SESSIONS.map((sess) => (
                        <th
                          key={sess}
                          className="py-3 px-1.5 text-center font-mono tabular-nums"
                        >
                          {sess}
                        </th>
                      ))}
                      <th className="py-3 px-3 text-right font-mono">Jumlah</th>
                      {canEdit && <th className="py-3 px-3 text-right">Urus</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((stu) => {
                      const hadirCount = ATTENDANCE_SESSIONS.filter(
                        (s) => stu.attendance?.[s] === true
                      ).length;
                      return (
                        <tr key={stu.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 sticky left-0 bg-white">
                            <p className="font-medium text-slate-900 text-sm">
                              {stu.nama}
                            </p>
                            <p className="text-xs text-slate-500">
                              {stu.kelas}
                              {canEdit && stu.noKp ? ` · ${stu.noKp}` : ''}
                            </p>
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-slate-600">
                            {stu.jantina}
                          </td>
                          {ATTENDANCE_SESSIONS.map((sess) => {
                            const checked = stu.attendance?.[sess] === true;
                            return (
                              <td key={sess} className="py-2.5 px-1.5 text-center">
                                {canEdit ? (
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => void toggleAttendance(stu, sess)}
                                    aria-label={`Kehadiran ${stu.nama} ${sess}`}
                                    className="w-4 h-4 accent-teal-700 rounded cursor-pointer"
                                  />
                                ) : (
                                  <span
                                    aria-label={checked ? 'Hadir' : 'Tidak ditanda'}
                                    className={`inline-block font-mono text-xs font-semibold ${
                                      checked ? 'text-emerald-700' : 'text-slate-300'
                                    }`}
                                  >
                                    {checked ? '✓' : '—'}
                                  </span>
                                )}
                              </td>
                            );
                          })}
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {hadirCount}/12
                          </td>
                          {canEdit && (
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openEditStudent(stu)}
                                className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void onDeleteStudent(stu.id)}
                                className="p-1 text-slate-400 hover:text-red-600 ml-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: Analisis Kehadiran */}
      {activeTab === 'analisis_kehadiran' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Analitik Penglibatan &amp; Kehadiran · {unit.name} ({year})
              </h3>
              <p className="text-xs text-slate-500">
                Rumusan peratusan kehadiran mengikut kelas dan sesi perjumpaan P1–P12.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pdfBusy}
                onClick={() => void exportPdf('analitik', 'preview')}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#0B3B8C]" />
                <span>Paparan PDF</span>
              </button>
              <button
                type="button"
                disabled={pdfBusy}
                onClick={() => void exportPdf('analitik', 'download')}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B3B8C] text-white text-xs font-medium rounded-lg hover:bg-[#082B66] disabled:opacity-60 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Muat Turun PDF</span>
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Jumlah Ahli Berdaftar</p>
              <p className="text-3xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                {attendanceStats.totalStudents}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Perjumpaan Direkod (P1–P12)</p>
              <p className="text-3xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                {attendanceStats.sessionCount}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Purata Kehadiran Keseluruhan</p>
              <p className="text-3xl font-semibold text-teal-700 font-mono tabular-nums mt-1">
                {attendanceStats.overallPct}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* By Class */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Analisis Kehadiran Mengikut Kelas
              </h3>
              {attendanceStats.perClass.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Tiada data murid untuk dianalisis.
                </p>
              ) : (
                <div className="space-y-3">
                  {attendanceStats.perClass.map((cls) => (
                    <div key={cls.kelas} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800">
                          {cls.kelas} ({cls.bilMurid} murid)
                        </span>
                        <span className="font-mono tabular-nums text-slate-600">
                          {cls.pct}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-teal-600 rounded-full transition-all"
                          style={{ width: `${cls.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* By Session */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Analisis Kehadiran Mengikut Perjumpaan (P1–P12)
              </h3>
              <div className="space-y-2.5">
                {attendanceStats.perSession.map((s) => (
                  <div key={s.session} className="flex items-center gap-3 text-xs">
                    <span className="font-mono w-8 text-slate-600 tabular-nums">
                      {s.session}
                    </span>
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-900 rounded-full transition-all"
                        style={{ width: `${s.pct}%` }}
                      />
                    </div>
                    <span className="font-mono tabular-nums text-slate-700 w-20 text-right">
                      {s.present}/{s.total} ({s.pct}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: Penyertaan & Pencapaian */}
      {activeTab === 'pencapaian' && (
        <PencapaianView
          year={year}
          units={[unit]}
          achievements={achievements}
          canEdit={canEdit}
          lockedUnit={unit}
          onSaveAchievement={onSaveAchievement}
          onDeleteAchievement={onDeleteAchievement}
        />
      )}

      {/* TAB 8: Rekod Perjumpaan Mingguan (OPR) Live Preview */}
      {activeTab === 'opr' && (
        <OprLiveEditor
          unit={unit}
          year={year}
          oprs={oprs}
          canEdit={canEdit}
          onSaveOpr={(o, isNew) => onSaveOpr(unit, o, isNew)}
          onDeleteOpr={onDeleteOpr}
        />
      )}

      <PdfPreviewModal preview={pdfPreview} onClose={() => setPdfPreview(null)} />
    </div>
  );
}
