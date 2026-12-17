import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  LayoutDashboard,
  Users,
  Folder,
  Trophy,
  Award,
  FileText,
  LogIn,
  LogOut,
  Menu,
  X,
  RefreshCw,
  Phone,
} from 'lucide-react';
import { auth, logoutUser, signInWithGoogle } from './firebase';
import {
  ADMIN_EMAIL,
  AVAILABLE_YEARS,
  DEFAULT_CIRCULARS_TEMPLATE,
  DEFAULT_ORG_TEMPLATE,
  INITIAL_UNITS,
  SCHOOL_ADDRESS,
  SCHOOL_ID,
  SCHOOL_NAME,
  SCHOOL_PHONE,
} from './constants/kokurikulumData';
import {
  batchSeedCirculars,
  batchSeedOrgMembers,
  createUnit,
  deleteDocByCollection,
  deleteUnitById,
  fetchCollectionBySchool,
  saveAchievement,
  saveCircular,
  saveCommitteeMember,
  saveConstitution,
  saveMeeting,
  saveOpr,
  saveOrgMember,
  savePajskGpsTrend,
  savePajskMaterial,
  saveStudent,
  saveUnitName,
  saveUnitPlan,
  syncAllDefaultUnits,
  upsertUserProfile,
} from './services/firestoreService';
import type {
  Achievement,
  Circular,
  KokurikulumUnit,
  MainMenuSection,
  OrgMember,
  PajskGpsTrend,
  PajskMaterial,
  SchoolYear,
  UnitCommittee,
  UnitConstitution,
  UnitMeeting,
  UnitOpr,
  UnitPlan,
  UnitStudent,
} from './types';
import { SchoolCrest } from './components/SchoolCrest';
import { DashboardOverview } from './components/DashboardOverview';
import { StrukturOrganisasiView } from './components/StrukturOrganisasiView';
import { SenaraiUnitView } from './components/SenaraiUnitView';
import { UnitWorkspaceView } from './components/unit/UnitWorkspaceView';
import { PencapaianView } from './components/PencapaianView';
import { PajskView } from './components/PajskView';
import { PekelilingView } from './components/PekelilingView';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const isOwner = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL
  );

  const [selectedYear, setSelectedYear] = useState<SchoolYear>(2026);
  const [activeMenu, setActiveMenu] = useState<MainMenuSection>('dashboard');
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);

  // Domain State
  const [persistedUnits, setPersistedUnits] = useState<KokurikulumUnit[]>([]);
  const [constitutions, setConstitutions] = useState<UnitConstitution[]>([]);
  const [meetings, setMeetings] = useState<UnitMeeting[]>([]);
  const [committees, setCommittees] = useState<UnitCommittee[]>([]);
  const [plans, setPlans] = useState<UnitPlan[]>([]);
  const [students, setStudents] = useState<UnitStudent[]>([]);
  const [oprs, setOprs] = useState<UnitOpr[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [orgMembers, setOrgMembers] = useState<OrgMember[]>([]);
  const [pajskMaterials, setPajskMaterials] = useState<PajskMaterial[]>([]);
  const [pajskGpsTrends, setPajskGpsTrends] = useState<PajskGpsTrend[]>([]);
  const [circulars, setCirculars] = useState<Circular[]>([]);

  // Merge persisted units with INITIAL_UNITS defaults so all 39 units appear immediately
  const persistedUnitIds = useMemo(
    () => new Set(persistedUnits.map((u) => u.id)),
    [persistedUnits]
  );

  const units: KokurikulumUnit[] = useMemo(() => {
    const map = new Map<string, KokurikulumUnit>();
    for (const def of INITIAL_UNITS) {
      map.set(def.id, {
        id: def.id,
        schoolId: SCHOOL_ID,
        name: def.name,
        category: def.category,
        order: def.order,
        hasPerlembagaan: def.category !== 'rumah_sukan',
        authorUid: user?.uid ?? '',
      });
    }
    for (const saved of persistedUnits) {
      if (saved.id === 'kp_seni_muzik_tari' && saved.name === 'Seni Muzik/ Tari') {
        map.set(saved.id, { ...saved, name: 'Seni & Muzik' });
      } else {
        map.set(saved.id, saved);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.order - b.order);
  }, [persistedUnits, user?.uid]);

  const selectedUnit = useMemo(
    () => units.find((u) => u.id === selectedUnitId) ?? null,
    [units, selectedUnitId]
  );

  const loadAllSchoolData = useCallback(async () => {
    setDataLoading(true);
    try {
      const [
        uList,
        cList,
        mList,
        ajkList,
        pList,
        sList,
        oList,
        achList,
        orgList,
        pajskList,
        pajskGpsList,
        circList,
      ] = await Promise.all([
        fetchCollectionBySchool<KokurikulumUnit>('units'),
        fetchCollectionBySchool<UnitConstitution>('unitConstitutions'),
        fetchCollectionBySchool<UnitMeeting>('unitMeetings'),
        fetchCollectionBySchool<UnitCommittee>('unitCommittees'),
        fetchCollectionBySchool<UnitPlan>('unitPlans'),
        fetchCollectionBySchool<UnitStudent>('unitStudents'),
        fetchCollectionBySchool<UnitOpr>('unitOprs'),
        fetchCollectionBySchool<Achievement>('achievements'),
        fetchCollectionBySchool<OrgMember>('orgMembers'),
        fetchCollectionBySchool<PajskMaterial>('pajskMaterials'),
        fetchCollectionBySchool<PajskGpsTrend>('pajskGpsTrends'),
        fetchCollectionBySchool<Circular>('circulars'),
      ]);
      setPersistedUnits(uList);
      setConstitutions(cList);
      setMeetings(mList);
      setCommittees(ajkList);
      setPlans(pList);
      setStudents(sList);
      setOprs(oList);
      setAchievements(achList);
      setOrgMembers(orgList);
      setPajskMaterials(pajskList);
      setPajskGpsTrends(pajskGpsList);
      setCirculars(circList);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllSchoolData();
  }, [loadAllSchoolData]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        return;
      }

      try {
        await upsertUserProfile(
          currentUser.uid,
          currentUser.email ?? '',
          currentUser.displayName ?? ''
        );
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Ralat pengesahan akaun.');
      }
    });
    return unsub;
  }, []);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Log masuk dibatalkan atau gagal.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await logoutUser();
    setAuthError(null);
  };

  const uid = user?.uid ?? '';

  // --- Handlers ---
  const handleSelectMenu = (section: MainMenuSection) => {
    setActiveMenu(section);
    setSelectedUnitId(null);
    setMobileNavOpen(false);
  };

  const handleOpenUnit = (unit: KokurikulumUnit) => {
    setActiveMenu('senarai_unit');
    setSelectedUnitId(unit.id);
    setMobileNavOpen(false);
  };

  const handleRenameUnit = async (unit: KokurikulumUnit, newName: string) => {
    await saveUnitName(unit, newName, uid, persistedUnitIds);
    setPersistedUnits((prev) => {
      const exists = prev.some((u) => u.id === unit.id);
      if (exists) {
        return prev.map((u) => (u.id === unit.id ? { ...u, name: newName } : u));
      }
      return [...prev, { ...unit, name: newName, authorUid: uid }];
    });
  };

  const handleCreateUnit = async (
    name: string,
    category: KokurikulumUnit['category']
  ) => {
    const order = units.filter((u) => u.category === category).length + 1;
    const created = await createUnit(name, category, order, uid);
    setPersistedUnits((prev) => [...prev, created]);
  };

  const handleDeleteUnit = async (unitId: string) => {
    await deleteUnitById(unitId);
    setPersistedUnits((prev) => prev.filter((u) => u.id !== unitId));
    if (selectedUnitId === unitId) setSelectedUnitId(null);
  };

  const handleSyncAllUnits = async () => {
    await syncAllDefaultUnits(uid, persistedUnitIds);
    const refreshed = await fetchCollectionBySchool<KokurikulumUnit>('units');
    setPersistedUnits(refreshed);
  };

  const navItems: { id: MainMenuSection; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Papan Pemuka', icon: LayoutDashboard },
    { id: 'struktur_organisasi', label: '1. Struktur Organisasi', icon: Users },
    { id: 'senarai_unit', label: '2. Senarai Unit Kokurikulum', icon: Folder },
    { id: 'pencapaian', label: '3. Penyertaan & Pencapaian', icon: Trophy },
    { id: 'pajsk', label: '4. PAJSK', icon: Award },
    { id: 'pekeliling', label: '5. Pekeliling / SPI', icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Crest Tri-Color Heritage Bar: Crimson Red, Gold, Royal Blue */}
      <div className="h-1 w-full grid grid-cols-3 no-print">
        <div className="bg-[#C8102E]" />
        <div className="bg-[#F5C400]" />
        <div className="bg-[#0B3B8C]" />
      </div>

      {/* Top Bar (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-8 h-16 flex items-center justify-between gap-8 no-print">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="Menu Navigasi"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => handleSelectMenu('dashboard')}
            className="flex items-center gap-2.5 text-left cursor-pointer whitespace-nowrap shrink-0"
          >
            <SchoolCrest className="w-9 h-9 shrink-0" />
            <span className="text-base font-bold tracking-tight text-[#082B66] whitespace-nowrap shrink-0">
              Unit Kokurikulum {SCHOOL_NAME}
            </span>
          </button>
        </div>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => handleSelectMenu('struktur_organisasi')}
            className={`hover:text-[#0B3B8C] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeMenu === 'struktur_organisasi' ? 'text-[#0B3B8C] font-semibold underline decoration-[#C8102E] decoration-2 underline-offset-8' : ''
            }`}
          >
            Organisasi
          </button>
          <button
            type="button"
            onClick={() => handleSelectMenu('senarai_unit')}
            className={`hover:text-[#0B3B8C] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeMenu === 'senarai_unit' ? 'text-[#0B3B8C] font-semibold underline decoration-[#C8102E] decoration-2 underline-offset-8' : ''
            }`}
          >
            Unit Kokurikulum
          </button>
          <button
            type="button"
            onClick={() => handleSelectMenu('pencapaian')}
            className={`hover:text-[#0B3B8C] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeMenu === 'pencapaian' ? 'text-[#0B3B8C] font-semibold underline decoration-[#C8102E] decoration-2 underline-offset-8' : ''
            }`}
          >
            Pencapaian
          </button>
          <button
            type="button"
            onClick={() => handleSelectMenu('pajsk')}
            className={`hover:text-[#0B3B8C] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeMenu === 'pajsk' ? 'text-[#0B3B8C] font-semibold underline decoration-[#C8102E] decoration-2 underline-offset-8' : ''
            }`}
          >
            PAJSK
          </button>
          <button
            type="button"
            onClick={() => handleSelectMenu('pekeliling')}
            className={`hover:text-[#0B3B8C] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeMenu === 'pekeliling' ? 'text-[#0B3B8C] font-semibold underline decoration-[#C8102E] decoration-2 underline-offset-8' : ''
            }`}
          >
            Pekeliling
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B3B8C] text-white text-xs font-semibold rounded-lg hover:bg-[#082B66] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log Keluar</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleSignIn()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B3B8C] text-white text-xs font-semibold rounded-lg hover:bg-[#082B66] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{authBusy ? 'Menyambung...' : 'Log Masuk Pemilik'}</span>
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 flex relative">
        {/* Mobile Sidebar Backdrop */}
        {mobileNavOpen && (
          <div
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-slate-900/30 z-30 lg:hidden no-print"
          />
        )}

        {/* Royal Blue Crest Sidebar */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-40 w-64 max-h-dvh lg:max-h-none overflow-y-auto lg:overflow-visible bg-[#082B66] text-white flex flex-col justify-between transition-transform duration-150 lg:translate-x-0 no-print ${
            mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="p-4 space-y-1.5 overflow-y-auto">
            <p className="px-3 py-2 text-xs font-semibold text-[#F5C400]">
              Menu Utama Portal
            </p>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeMenu === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectMenu(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#082B66] font-semibold shadow-sm'
                      : 'text-blue-100 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#C8102E]' : 'text-blue-200'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 border-t border-white/15 text-xs space-y-1">
            {isOwner ? (
              <>
                <p className="font-semibold text-white truncate">
                  {user?.displayName || 'Pemilik Portal'}
                </p>
                <p className="text-blue-200 truncate">{user?.email}</p>
                <p className="text-[#F5C400] font-medium">
                  Pemilik · Mod Suntingan Aktif
                </p>
              </>
            ) : user ? (
              <>
                <p className="font-semibold text-white truncate">
                  {user.displayName || 'Pelawat'}
                </p>
                <p className="text-blue-200 truncate">{user.email}</p>
                <p className="text-amber-200 font-medium">
                  Akaun Bukan Pemilik (Paparan Sahaja)
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold text-white">Paparan Umum (Viewer)</p>
                <p className="text-blue-200">
                  Suntingan terhad kepada pemilik sahaja
                </p>
              </>
            )}
          </div>
        </aside>

        {/* Main Content Viewport with Campus Aerial Background */}
        <div className="flex-1 min-w-0 relative">
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none z-0 overflow-hidden no-print"
          >
            <div className="sticky top-16 h-[calc(100vh-4rem)] w-full overflow-hidden">
              <img
                src="/assets/aistudio/background_db_71ea202f.jpeg"
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-slate-50/30 via-slate-50/45 to-slate-100/60" />
            </div>
          </div>

          <main className="relative z-10 p-4 sm:p-6 lg:p-8 max-w-[1440px]">
          {authError && (
            <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-3 text-xs text-red-700 no-print">
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="font-semibold underline cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}
          {/* Workspace Toolbar: Green & Yellow SMK Mergong Address Bar + Year Selector */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6 px-4 py-3 bg-gradient-to-r from-emerald-200/95 via-lime-100/95 to-yellow-200/95 backdrop-blur-sm border border-emerald-400/70 rounded-xl shadow-sm no-print">
            <div className="text-xs text-slate-800 flex flex-wrap items-center gap-2 font-medium">
              <span className="font-bold text-[#064E3B]">{SCHOOL_NAME}</span>
              <span aria-hidden="true" className="text-emerald-700">·</span>
              <span>{SCHOOL_ADDRESS}</span>
              <span aria-hidden="true" className="text-emerald-700">·</span>
              <span className="inline-flex items-center gap-1 font-semibold font-mono tabular-nums text-[#064E3B]">
                <Phone className="w-3.5 h-3.5" />
                <span>Tel: {SCHOOL_PHONE}</span>
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void loadAllSchoolData()}
                title="Muat Semula Data"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 bg-white text-xs font-medium text-slate-600 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${dataLoading ? 'animate-spin' : ''}`}
                />
                <span>Segarkan</span>
              </button>

              {activeMenu === 'pajsk' ? (
                <div className="px-3.5 py-1.5 text-xs font-semibold font-mono tabular-nums rounded-lg bg-[#0B3B8C] text-white">
                  PAJSK · Tahun 2023 – 2027
                </div>
              ) : activeMenu === 'pekeliling' ? (
                <div className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0B3B8C] text-white">
                  Arkib SPI · Senarai Keseluruhan
                </div>
              ) : (
                <div
                  role="group"
                  aria-label="Pilihan Tahun Persekolahan"
                  className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                >
                  {AVAILABLE_YEARS.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setSelectedYear(yr)}
                      className={`px-3.5 py-1.5 text-xs font-semibold font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedYear === yr
                          ? 'bg-[#0B3B8C] text-white shadow-sm'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      Tahun {yr}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Active Page View */}
          {activeMenu === 'dashboard' && (
            <DashboardOverview
              year={selectedYear}
              units={units}
              achievements={achievements}
              pajskMaterials={pajskMaterials}
              oprs={oprs}
              circulars={circulars}
              onNavigate={handleSelectMenu}
              onSelectUnit={handleOpenUnit}
            />
          )}

          {activeMenu === 'struktur_organisasi' && (
            <StrukturOrganisasiView
              year={selectedYear}
              members={orgMembers}
              canEdit={isOwner}
              onSaveMember={async (member, isNew) => {
                const id = await saveOrgMember(member, isNew, uid);
                setOrgMembers((prev) =>
                  isNew
                    ? [...prev, { ...member, id, schoolId: SCHOOL_ID, authorUid: uid }]
                    : prev.map((m) => (m.id === id ? { ...m, ...member } : m))
                );
              }}
              onDeleteMember={async (id) => {
                await deleteDocByCollection('orgMembers', id);
                setOrgMembers((prev) => prev.filter((m) => m.id !== id));
              }}
              onSeedDefault={async () => {
                const created = await batchSeedOrgMembers(
                  DEFAULT_ORG_TEMPLATE.map((t) => ({ ...t, year: selectedYear })),
                  uid
                );
                setOrgMembers((prev) => [...prev, ...created]);
              }}
            />
          )}

          {activeMenu === 'senarai_unit' && !selectedUnit && (
            <SenaraiUnitView
              units={units}
              persistedUnitIds={persistedUnitIds}
              canEdit={isOwner}
              onSelectUnit={handleOpenUnit}
              onRenameUnit={handleRenameUnit}
              onCreateUnit={handleCreateUnit}
              onDeleteUnit={handleDeleteUnit}
              onSyncAllUnits={handleSyncAllUnits}
            />
          )}

          {activeMenu === 'senarai_unit' && selectedUnit && (
            <UnitWorkspaceView
              key={`${selectedUnit.id}_${selectedYear}`}
              unit={selectedUnit}
              year={selectedYear}
              constitutions={constitutions}
              meetings={meetings}
              committees={committees}
              plans={plans}
              students={students}
              oprs={oprs}
              achievements={achievements}
              canEdit={isOwner}
              onBack={() => setSelectedUnitId(null)}
              onRenameUnit={handleRenameUnit}
              onSaveConstitution={async (unit, data, isNew) => {
                const docId = await saveConstitution(
                  unit,
                  selectedYear,
                  data,
                  uid,
                  persistedUnitIds,
                  isNew
                );
                setConstitutions((prev) =>
                  isNew
                    ? [
                        ...prev,
                        {
                          id: docId,
                          schoolId: SCHOOL_ID,
                          unitId: unit.id,
                          year: selectedYear,
                          ...data,
                          authorUid: uid,
                        },
                      ]
                    : prev.map((c) => (c.id === docId ? { ...c, ...data } : c))
                );
              }}
              onSaveMeeting={async (unit, meeting, isNew) => {
                const id = await saveMeeting(
                  unit,
                  meeting,
                  isNew,
                  uid,
                  persistedUnitIds
                );
                setMeetings((prev) =>
                  isNew
                    ? [
                        { ...meeting, id, schoolId: SCHOOL_ID, authorUid: uid },
                        ...prev,
                      ]
                    : prev.map((m) => (m.id === id ? { ...m, ...meeting } : m))
                );
                return id;
              }}
              onDeleteMeeting={async (id) => {
                await deleteDocByCollection('unitMeetings', id);
                setMeetings((prev) => prev.filter((m) => m.id !== id));
              }}
              onSaveCommittee={async (unit, member, isNew) => {
                const id = await saveCommitteeMember(
                  unit,
                  member,
                  isNew,
                  uid,
                  persistedUnitIds
                );
                setCommittees((prev) =>
                  isNew
                    ? [...prev, { ...member, id, schoolId: SCHOOL_ID, authorUid: uid }]
                    : prev.map((c) => (c.id === id ? { ...c, ...member } : c))
                );
              }}
              onDeleteCommittee={async (id) => {
                await deleteDocByCollection('unitCommittees', id);
                setCommittees((prev) => prev.filter((c) => c.id !== id));
              }}
              onSavePlan={async (unit, plan, isNew) => {
                const id = await saveUnitPlan(
                  unit,
                  plan,
                  isNew,
                  uid,
                  persistedUnitIds
                );
                setPlans((prev) =>
                  isNew
                    ? [...prev, { ...plan, id, schoolId: SCHOOL_ID, authorUid: uid }]
                    : prev.map((p) => (p.id === id ? { ...p, ...plan } : p))
                );
              }}
              onDeletePlan={async (id) => {
                await deleteDocByCollection('unitPlans', id);
                setPlans((prev) => prev.filter((p) => p.id !== id));
              }}
              onSaveStudent={async (unit, student, isNew) => {
                const id = await saveStudent(
                  unit,
                  student,
                  isNew,
                  uid,
                  persistedUnitIds
                );
                setStudents((prev) =>
                  isNew
                    ? [...prev, { ...student, id, schoolId: SCHOOL_ID, authorUid: uid }]
                    : prev.map((s) => (s.id === id ? { ...s, ...student } : s))
                );
              }}
              onDeleteStudent={async (id) => {
                await deleteDocByCollection('unitStudents', id);
                setStudents((prev) => prev.filter((s) => s.id !== id));
              }}
              onSaveOpr={async (unit, opr, isNew) => {
                const id = await saveOpr(unit, opr, isNew, uid, persistedUnitIds);
                setOprs((prev) =>
                  isNew
                    ? [{ ...opr, id, schoolId: SCHOOL_ID, authorUid: uid }, ...prev]
                    : prev.map((o) => (o.id === id ? { ...o, ...opr } : o))
                );
                return id;
              }}
              onDeleteOpr={async (id) => {
                await deleteDocByCollection('unitOprs', id);
                setOprs((prev) => prev.filter((o) => o.id !== id));
              }}
              onSaveAchievement={async (unit, ach, isNew) => {
                const id = await saveAchievement(
                  unit,
                  ach,
                  isNew,
                  uid,
                  persistedUnitIds
                );
                setAchievements((prev) =>
                  isNew
                    ? [{ ...ach, id, schoolId: SCHOOL_ID, authorUid: uid }, ...prev]
                    : prev.map((a) => (a.id === id ? { ...a, ...ach } : a))
                );
              }}
              onDeleteAchievement={async (id) => {
                await deleteDocByCollection('achievements', id);
                setAchievements((prev) => prev.filter((a) => a.id !== id));
              }}
            />
          )}

          {activeMenu === 'pencapaian' && (
            <PencapaianView
              year={selectedYear}
              units={units}
              achievements={achievements}
              canEdit={isOwner}
              onSaveAchievement={async (unit, ach, isNew) => {
                const id = await saveAchievement(
                  unit,
                  ach,
                  isNew,
                  uid,
                  persistedUnitIds
                );
                setAchievements((prev) =>
                  isNew
                    ? [{ ...ach, id, schoolId: SCHOOL_ID, authorUid: uid }, ...prev]
                    : prev.map((a) => (a.id === id ? { ...a, ...ach } : a))
                );
              }}
              onDeleteAchievement={async (id) => {
                await deleteDocByCollection('achievements', id);
                setAchievements((prev) => prev.filter((a) => a.id !== id));
              }}
            />
          )}

          {activeMenu === 'pajsk' && (
            <PajskView
              materials={pajskMaterials}
              gpsTrends={pajskGpsTrends}
              canEdit={isOwner}
              onSaveMaterial={async (mat, isNew) => {
                const id = await savePajskMaterial(mat, isNew, uid);
                setPajskMaterials((prev) =>
                  isNew
                    ? [{ ...mat, id, schoolId: SCHOOL_ID, authorUid: uid }, ...prev]
                    : prev.map((m) => (m.id === id ? { ...m, ...mat } : m))
                );
              }}
              onDeleteMaterial={async (id) => {
                await deleteDocByCollection('pajskMaterials', id);
                setPajskMaterials((prev) => prev.filter((m) => m.id !== id));
              }}
              onSaveGpsTrend={async (entry, isNew) => {
                const id = await savePajskGpsTrend(entry, isNew, uid);
                setPajskGpsTrends((prev) =>
                  isNew
                    ? [...prev, { ...entry, id, schoolId: SCHOOL_ID, authorUid: uid }]
                    : prev.map((t) => (t.id === id ? { ...t, ...entry } : t))
                );
              }}
              onDeleteGpsTrend={async (id) => {
                await deleteDocByCollection('pajskGpsTrends', id);
                setPajskGpsTrends((prev) => prev.filter((t) => t.id !== id));
              }}
            />
          )}

          {activeMenu === 'pekeliling' && (
            <PekelilingView
              circulars={circulars}
              canEdit={isOwner}
              onSaveCircular={async (circ, isNew) => {
                const id = await saveCircular(circ, isNew, uid);
                setCirculars((prev) =>
                  isNew
                    ? [{ ...circ, id, schoolId: SCHOOL_ID, authorUid: uid }, ...prev]
                    : prev.map((c) => (c.id === id ? { ...c, ...circ } : c))
                );
              }}
              onDeleteCircular={async (id) => {
                await deleteDocByCollection('circulars', id);
                setCirculars((prev) => prev.filter((c) => c.id !== id));
              }}
              onSeedDefault={async () => {
                const created = await batchSeedCirculars(
                  DEFAULT_CIRCULARS_TEMPLATE.map((t) => ({
                    ...t,
                    year: 2026,
                  })),
                  uid
                );
                setCirculars((prev) => [...prev, ...created]);
              }}
            />
          )}
          </main>
        </div>
      </div>
    </div>
  );
}
