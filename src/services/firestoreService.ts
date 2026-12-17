import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  INITIAL_UNITS,
  SCHOOL_ID,
  generateSafeId,
} from '../constants/kokurikulumData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AccessRequest,
  Achievement,
  Circular,
  KokurikulumUnit,
  OrgMember,
  PajskGpsTrend,
  PajskMaterial,
  PajskRecord,
  SchoolYear,
  StaffMember,
  UnitCommittee,
  UnitConstitution,
  UnitMeeting,
  UnitOpr,
  UnitPlan,
  UnitStudent,
  UserProfile,
} from '../types';

export async function fetchCollectionBySchool<T>(
  collectionName: string,
  maxDocs = 400
): Promise<T[]> {
  try {
    const q = query(
      collection(db, collectionName),
      where('schoolId', '==', SCHOOL_ID),
      limit(maxDocs)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })) as T[];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function upsertUserProfile(
  uid: string,
  email: string,
  displayName: string
): Promise<UserProfile> {
  const ref = doc(db, 'users', uid);
  const role: 'admin' | 'guru' = email.toLowerCase() === ADMIN_EMAIL ? 'admin' : 'guru';
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid,
        email: email.slice(0, 200),
        displayName: (displayName || email.split('@')[0] || 'Guru').slice(0, 120),
        role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      uid,
      email,
      displayName: displayName || email.split('@')[0] || 'Guru',
      role,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function checkStaffAccess(
  uid: string,
  email: string | null | undefined
): Promise<{ isAdmin: boolean; isStaff: boolean; requestStatus: 'none' | 'pending' | 'approved' | 'rejected' }> {
  const isBootstrappedAdmin = email?.toLowerCase() === ADMIN_EMAIL;
  if (isBootstrappedAdmin) {
    return { isAdmin: true, isStaff: true, requestStatus: 'approved' };
  }

  try {
    const staffSnap = await getDoc(doc(db, 'staff', uid));
    if (staffSnap.exists() && staffSnap.data()?.status === 'active') {
      return { isAdmin: false, isStaff: true, requestStatus: 'approved' };
    }
    const reqSnap = await getDoc(doc(db, 'accessRequests', uid));
    if (reqSnap.exists()) {
      const status = reqSnap.data()?.status as 'pending' | 'approved' | 'rejected';
      return { isAdmin: false, isStaff: false, requestStatus: status || 'pending' };
    }
    return { isAdmin: false, isStaff: false, requestStatus: 'none' };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `staff/${uid}`);
  }
}

export async function submitAccessRequest(
  uid: string,
  email: string,
  displayName: string,
  jawatan: string
): Promise<void> {
  const path = `accessRequests/${uid}`;
  try {
    await setDoc(doc(db, 'accessRequests', uid), {
      uid,
      email: email.slice(0, 200),
      displayName: displayName.slice(0, 120),
      jawatan: jawatan.trim().slice(0, 120) || 'Guru Penasihat',
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchStaffAndRequests(): Promise<{
  staff: StaffMember[];
  requests: AccessRequest[];
}> {
  try {
    const [staffSnap, reqSnap] = await Promise.all([
      getDocs(query(collection(db, 'staff'), limit(200))),
      getDocs(query(collection(db, 'accessRequests'), limit(200))),
    ]);
    return {
      staff: staffSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffMember, 'id'>) })),
      requests: reqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AccessRequest, 'id'>) })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'staff');
  }
}

export async function approveStaffRequest(
  reqItem: AccessRequest,
  adminUid: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'accessRequests', reqItem.uid), {
      status: 'approved',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'staff', reqItem.uid), {
      uid: reqItem.uid,
      email: reqItem.email.slice(0, 200),
      displayName: reqItem.displayName.slice(0, 120),
      status: 'active',
      addedBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `staff/${reqItem.uid}`);
  }
}

export async function updateStaffStatus(
  staffItem: StaffMember,
  newStatus: 'active' | 'revoked',
  adminUid: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'staff', staffItem.uid), {
      status: newStatus,
      addedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `staff/${staffItem.uid}`);
  }
}

export async function ensureUnitDocument(
  unit: KokurikulumUnit,
  authorUid: string,
  persistedUnitIds: Set<string>
): Promise<void> {
  if (persistedUnitIds.has(unit.id)) return;
  try {
    const existing = await getDoc(doc(db, 'units', unit.id));
    if (!existing.exists()) {
      await setDoc(doc(db, 'units', unit.id), {
        schoolId: SCHOOL_ID,
        name: unit.name.slice(0, 120),
        category: unit.category,
        order: Math.round(unit.order),
        hasPerlembagaan: unit.category !== 'rumah_sukan',
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    persistedUnitIds.add(unit.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `units/${unit.id}`);
  }
}

export async function syncAllDefaultUnits(
  authorUid: string,
  existingIds: Set<string>
): Promise<void> {
  try {
    const batch = writeBatch(db);
    let count = 0;
    for (const u of INITIAL_UNITS) {
      if (!existingIds.has(u.id)) {
        batch.set(doc(db, 'units', u.id), {
          schoolId: SCHOOL_ID,
          name: u.name,
          category: u.category,
          order: u.order,
          hasPerlembagaan: u.category !== 'rumah_sukan',
          authorUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        count++;
      }
    }
    if (count > 0) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'units');
  }
}

export async function saveUnitName(
  unit: KokurikulumUnit,
  newName: string,
  authorUid: string,
  persistedIds: Set<string>
): Promise<void> {
  const cleanName = newName.trim().slice(0, 120);
  if (!cleanName) return;
  try {
    if (!persistedIds.has(unit.id)) {
      await setDoc(doc(db, 'units', unit.id), {
        schoolId: SCHOOL_ID,
        name: cleanName,
        category: unit.category,
        order: Math.round(unit.order),
        hasPerlembagaan: unit.category !== 'rumah_sukan',
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      persistedIds.add(unit.id);
    } else {
      await updateDoc(doc(db, 'units', unit.id), {
        name: cleanName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `units/${unit.id}`);
  }
}

export async function createUnit(
  name: string,
  category: KokurikulumUnit['category'],
  order: number,
  authorUid: string
): Promise<KokurikulumUnit> {
  const id = generateSafeId('unit');
  const cleanName = name.trim().slice(0, 120);
  const payload = {
    schoolId: SCHOOL_ID,
    name: cleanName,
    category,
    order: Math.round(order),
    hasPerlembagaan: category !== 'rumah_sukan',
    authorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'units', id), payload);
    return {
      id,
      schoolId: SCHOOL_ID,
      name: cleanName,
      category,
      order: Math.round(order),
      hasPerlembagaan: category !== 'rumah_sukan',
      authorUid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `units/${id}`);
  }
}

export async function deleteUnitById(unitId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'units', unitId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `units/${unitId}`);
  }
}

export async function saveConstitution(
  unit: KokurikulumUnit,
  year: SchoolYear,
  data: Omit<UnitConstitution, 'id' | 'schoolId' | 'unitId' | 'year' | 'authorUid'>,
  authorUid: string,
  persistedUnitIds: Set<string>,
  isNew: boolean
): Promise<string> {
  await ensureUnitDocument(unit, authorUid, persistedUnitIds);
  const docId = `${unit.id}_${year}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'unitConstitutions', docId), {
        schoolId: SCHOOL_ID,
        unitId: unit.id,
        year,
        namaUnit: data.namaUnit.trim().slice(0, 160) || unit.name,
        matlamat: data.matlamat.slice(0, 4000),
        keahlian: data.keahlian.slice(0, 4000),
        jawatankuasa: data.jawatankuasa.slice(0, 4000),
        kewangan: data.kewangan.slice(0, 4000),
        peraturan: data.peraturan.slice(0, 4000),
        pindaan: data.pindaan.slice(0, 4000),
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'unitConstitutions', docId), {
        namaUnit: data.namaUnit.trim().slice(0, 160) || unit.name,
        matlamat: data.matlamat.slice(0, 4000),
        keahlian: data.keahlian.slice(0, 4000),
        jawatankuasa: data.jawatankuasa.slice(0, 4000),
        kewangan: data.kewangan.slice(0, 4000),
        peraturan: data.peraturan.slice(0, 4000),
        pindaan: data.pindaan.slice(0, 4000),
        updatedAt: serverTimestamp(),
      });
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `unitConstitutions/${docId}`);
  }
}

export async function saveMeeting(
  unit: KokurikulumUnit,
  meeting: Omit<UnitMeeting, 'schoolId' | 'authorUid'>,
  isNew: boolean,
  authorUid: string,
  persistedUnitIds: Set<string>
): Promise<string> {
  await ensureUnitDocument(unit, authorUid, persistedUnitIds);
  const id = meeting.id || generateSafeId('minit');
  const fields = {
    bilangan: meeting.bilangan.trim().slice(0, 80) || 'Bil. 1',
    tajuk: meeting.tajuk.trim().slice(0, 200) || `Mesyuarat ${unit.name}`,
    tarikh: meeting.tarikh.slice(0, 40),
    masa: meeting.masa.slice(0, 60),
    tempat: meeting.tempat.slice(0, 160),
    kehadiranGuru: meeting.kehadiranGuru.slice(0, 1500),
    kehadiranMurid: meeting.kehadiranMurid.slice(0, 200),
    perutusan: meeting.perutusan.slice(0, 4000),
    perkaraBerbangkit: meeting.perkaraBerbangkit.slice(0, 4000),
    laporanAktiviti: meeting.laporanAktiviti.slice(0, 4000),
    halLain: meeting.halLain.slice(0, 4000),
    penangguhan: meeting.penangguhan.slice(0, 1000),
    disediakanOleh: meeting.disediakanOleh.slice(0, 120),
    disemakOleh: meeting.disemakOleh.slice(0, 120),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'unitMeetings', id), {
        schoolId: SCHOOL_ID,
        unitId: unit.id,
        year: meeting.year,
        ...fields,
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'unitMeetings', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `unitMeetings/${id}`);
  }
}

export async function deleteDocByCollection(
  collectionName: string,
  id: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, collectionName, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${id}`);
  }
}

export async function saveCommitteeMember(
  unit: KokurikulumUnit,
  member: Omit<UnitCommittee, 'schoolId' | 'authorUid'>,
  isNew: boolean,
  authorUid: string,
  persistedUnitIds: Set<string>
): Promise<string> {
  await ensureUnitDocument(unit, authorUid, persistedUnitIds);
  const id = member.id || generateSafeId('ajk');
  const fields = {
    jawatan: member.jawatan.trim().slice(0, 120),
    nama: member.nama.trim().slice(0, 160),
    kelas: member.kelas.trim().slice(0, 60),
    kategori: member.kategori,
    order: Math.round(member.order),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'unitCommittees', id), {
        schoolId: SCHOOL_ID,
        unitId: unit.id,
        year: member.year,
        ...fields,
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'unitCommittees', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `unitCommittees/${id}`);
  }
}

export async function saveUnitPlan(
  unit: KokurikulumUnit,
  plan: Omit<UnitPlan, 'schoolId' | 'authorUid'>,
  isNew: boolean,
  authorUid: string,
  persistedUnitIds: Set<string>
): Promise<string> {
  await ensureUnitDocument(unit, authorUid, persistedUnitIds);
  const id = plan.id || generateSafeId('plan');
  const fields = {
    bulan: plan.bulan.trim().slice(0, 60),
    minggu: plan.minggu.trim().slice(0, 40),
    aktiviti: plan.aktiviti.trim().slice(0, 240),
    objektif: plan.objektif.slice(0, 1000),
    sasaran: plan.sasaran.slice(0, 200),
    guruBertanggungjawab: plan.guruBertanggungjawab.slice(0, 200),
    status: plan.status,
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'unitPlans', id), {
        schoolId: SCHOOL_ID,
        unitId: unit.id,
        year: plan.year,
        ...fields,
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'unitPlans', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `unitPlans/${id}`);
  }
}

export async function saveStudent(
  unit: KokurikulumUnit,
  student: Omit<UnitStudent, 'schoolId' | 'authorUid'>,
  isNew: boolean,
  authorUid: string,
  persistedUnitIds: Set<string>
): Promise<string> {
  await ensureUnitDocument(unit, authorUid, persistedUnitIds);
  const id = student.id || generateSafeId('stu');
  const fields = {
    nama: student.nama.trim().slice(0, 160),
    kelas: student.kelas.trim().slice(0, 60),
    noKp: student.noKp.trim().slice(0, 30),
    jantina: student.jantina,
    attendance: student.attendance || {},
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'unitStudents', id), {
        schoolId: SCHOOL_ID,
        unitId: unit.id,
        year: student.year,
        ...fields,
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'unitStudents', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `unitStudents/${id}`);
  }
}

export async function saveOpr(
  unit: KokurikulumUnit,
  opr: Omit<UnitOpr, 'schoolId' | 'authorUid'>,
  isNew: boolean,
  authorUid: string,
  persistedUnitIds: Set<string>
): Promise<string> {
  await ensureUnitDocument(unit, authorUid, persistedUnitIds);
  const id = opr.id || generateSafeId('opr');
  const fields = {
    bilangan: opr.bilangan.trim().slice(0, 40) || 'Perjumpaan 1',
    tajuk: opr.tajuk.trim().slice(0, 200) || `Aktiviti Mingguan ${unit.name}`,
    tarikh: opr.tarikh.slice(0, 40),
    masa: opr.masa.slice(0, 60),
    tempat: opr.tempat.slice(0, 160),
    kehadiranLelaki: Math.max(0, Math.round(opr.kehadiranLelaki)),
    kehadiranPerempuan: Math.max(0, Math.round(opr.kehadiranPerempuan)),
    jumlahAhli: Math.max(0, Math.round(opr.jumlahAhli)),
    objektif: opr.objektif.slice(0, 2500),
    aktiviti: opr.aktiviti.slice(0, 3500),
    kekuatan: opr.kekuatan.slice(0, 2000),
    penambahbaikan: opr.penambahbaikan.slice(0, 2000),
    guruPelapor: opr.guruPelapor.slice(0, 120),
    imageUrl: opr.imageUrl.slice(0, 500),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'unitOprs', id), {
        schoolId: SCHOOL_ID,
        unitId: unit.id,
        year: opr.year,
        ...fields,
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'unitOprs', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `unitOprs/${id}`);
  }
}

export async function saveAchievement(
  unit: KokurikulumUnit,
  achievement: Omit<Achievement, 'schoolId' | 'authorUid'>,
  isNew: boolean,
  authorUid: string,
  persistedUnitIds: Set<string>
): Promise<string> {
  await ensureUnitDocument(unit, authorUid, persistedUnitIds);
  const id = achievement.id || generateSafeId('ach');
  const fields = {
    unitName: unit.name.slice(0, 140),
    category: unit.category,
    year: achievement.year,
    namaMurid: achievement.namaMurid.trim().slice(0, 200),
    kelas: achievement.kelas.trim().slice(0, 60),
    namaProgram: achievement.namaProgram.trim().slice(0, 240),
    tarikh: achievement.tarikh.slice(0, 40),
    peringkat: achievement.peringkat,
    pencapaian: achievement.pencapaian,
    catatan: achievement.catatan.slice(0, 1000),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'achievements', id), {
        schoolId: SCHOOL_ID,
        unitId: unit.id,
        ...fields,
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'achievements', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `achievements/${id}`);
  }
}

export async function saveOrgMember(
  member: Omit<OrgMember, 'schoolId' | 'authorUid'>,
  isNew: boolean,
  authorUid: string
): Promise<string> {
  const id = member.id || generateSafeId('org');
  const fields = {
    year: member.year,
    nama: member.nama.trim().slice(0, 160),
    jawatan: member.jawatan.trim().slice(0, 160),
    bahagian: member.bahagian,
    order: Math.round(member.order),
    slotKey: (member.slotKey ?? '').slice(0, 80),
    photoUrl: (member.photoUrl ?? '').slice(0, 60000),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'orgMembers', id), {
        schoolId: SCHOOL_ID,
        ...fields,
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'orgMembers', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orgMembers/${id}`);
  }
}

export async function batchSeedOrgMembers(
  members: Array<Omit<OrgMember, 'id' | 'schoolId' | 'authorUid'>>,
  authorUid: string
): Promise<OrgMember[]> {
  try {
    const batch = writeBatch(db);
    const created: OrgMember[] = [];
    for (const m of members) {
      const id = generateSafeId('org');
      batch.set(doc(db, 'orgMembers', id), {
        schoolId: SCHOOL_ID,
        year: m.year,
        nama: m.nama.slice(0, 160),
        jawatan: m.jawatan.slice(0, 160),
        bahagian: m.bahagian,
        order: Math.round(m.order),
        slotKey: (m.slotKey ?? '').slice(0, 80),
        photoUrl: (m.photoUrl ?? '').slice(0, 60000),
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      created.push({
        id,
        schoolId: SCHOOL_ID,
        ...m,
        slotKey: (m.slotKey ?? '').slice(0, 80),
        photoUrl: (m.photoUrl ?? '').slice(0, 60000),
        authorUid,
      });
    }
    await batch.commit();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'orgMembers');
  }
}

export async function savePajskRecord(
  record: Omit<PajskRecord, 'schoolId' | 'authorUid'>,
  isNew: boolean,
  authorUid: string
): Promise<string> {
  const id = record.id || generateSafeId('pajsk');
  const fields = {
    year: record.year,
    namaMurid: record.namaMurid.trim().slice(0, 160),
    kelas: record.kelas.trim().slice(0, 60),
    unitBeruniform: record.unitBeruniform.trim().slice(0, 120),
    kelabPersatuan: record.kelabPersatuan.trim().slice(0, 120),
    sukanPermainan: record.sukanPermainan.trim().slice(0, 120),
    jawatan: record.jawatan.trim().slice(0, 100),
    kehadiranPeratus: Math.min(100, Math.max(0, Number(record.kehadiranPeratus))),
    peringkat: record.peringkat,
    pencapaian: record.pencapaian,
    skorMarkah: Math.min(100, Math.max(0, Number(record.skorMarkah))),
    gred: record.gred,
    catatan: record.catatan.slice(0, 500),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'pajskRecords', id), {
        schoolId: SCHOOL_ID,
        ...fields,
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'pajskRecords', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pajskRecords/${id}`);
  }
}

export async function savePajskMaterial(
  material: Omit<PajskMaterial, 'schoolId' | 'authorUid'>,
  isNew: boolean,
  authorUid: string
): Promise<string> {
  const id = material.id || generateSafeId('pajsk_gps');
  const fields = {
    year: material.year,
    category: material.category,
    tajuk: material.tajuk.trim().slice(0, 200),
    nilaiGps: material.nilaiGps.trim().slice(0, 40),
    catatan: material.catatan.trim().slice(0, 1000),
    fileName: material.fileName.trim().slice(0, 240),
    fileMimeType: material.fileMimeType.trim().slice(0, 120),
    fileData: material.fileData.slice(0, 750000),
    externalUrl: material.externalUrl.trim().slice(0, 500),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'pajskMaterials', id), {
        schoolId: SCHOOL_ID,
        ...fields,
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'pajskMaterials', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pajskMaterials/${id}`);
  }
}

export async function savePajskGpsTrend(
  entry: Omit<PajskGpsTrend, 'schoolId' | 'authorUid'>,
  isNew: boolean,
  authorUid: string
): Promise<string> {
  const safeYear = Math.min(2050, Math.max(2023, Math.round(Number(entry.year))));
  const id = entry.id || `gps_${safeYear}`;
  const rawScore = Number(entry.gpsScore);
  const clampedScore = Math.round(Math.min(5, Math.max(0, Number.isFinite(rawScore) ? rawScore : 0)) * 100) / 100;
  const fields = {
    gpsScore: clampedScore,
    catatan: entry.catatan.trim().slice(0, 300),
    isManual: Boolean(entry.isManual),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'pajskGpsTrends', id), {
        schoolId: SCHOOL_ID,
        year: safeYear,
        ...fields,
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'pajskGpsTrends', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pajskGpsTrends/${id}`);
  }
}

export async function saveCircular(
  circular: Omit<Circular, 'schoolId' | 'authorUid'>,
  isNew: boolean,
  authorUid: string
): Promise<string> {
  const id = circular.id || generateSafeId('spi');
  const fields = {
    year: circular.year,
    noRujukan: circular.noRujukan.trim().slice(0, 120),
    tajuk: circular.tajuk.trim().slice(0, 280),
    tarikh: circular.tarikh.slice(0, 40),
    kategori: circular.kategori,
    ringkasan: circular.ringkasan.slice(0, 2000),
    pautan: circular.pautan.slice(0, 500),
    fileName: (circular.fileName ?? '').slice(0, 240),
    fileMimeType: (circular.fileMimeType ?? '').slice(0, 120),
    fileData: (circular.fileData ?? '').slice(0, 750000),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'circulars', id), {
        schoolId: SCHOOL_ID,
        ...fields,
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'circulars', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `circulars/${id}`);
  }
}

export async function batchSeedCirculars(
  items: Array<Omit<Circular, 'id' | 'schoolId' | 'authorUid'>>,
  authorUid: string
): Promise<Circular[]> {
  try {
    const batch = writeBatch(db);
    const created: Circular[] = [];
    for (const item of items) {
      const id = generateSafeId('spi');
      const payload = {
        schoolId: SCHOOL_ID,
        year: item.year,
        noRujukan: item.noRujukan.trim().slice(0, 120),
        tajuk: item.tajuk.trim().slice(0, 280),
        tarikh: item.tarikh.slice(0, 40),
        kategori: item.kategori,
        ringkasan: item.ringkasan.slice(0, 2000),
        pautan: item.pautan.slice(0, 500),
        fileName: (item.fileName ?? '').slice(0, 240),
        fileMimeType: (item.fileMimeType ?? '').slice(0, 120),
        fileData: (item.fileData ?? '').slice(0, 750000),
      } as const;
      batch.set(doc(db, 'circulars', id), {
        ...payload,
        authorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      created.push({
        id,
        ...payload,
        authorUid,
      });
    }
    await batch.commit();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'circulars');
  }
}
