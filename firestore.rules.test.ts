/**
 * Phase 0 Security Test Specification for SMK Mergong Kokurikulum Firestore Rules
 * Verifies the "Dirty Dozen" adversarial payloads return PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenTests: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on units',
    operation: 'list',
    path: '/units',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Email spoofing without email_verified',
    operation: 'create',
    path: '/units/kadet_polis',
    auth: { uid: 'attacker1', email: 'unitkokusmkm@gmail.com', email_verified: false },
    payload: { schoolId: 'smk-mergong', name: 'Fake', category: 'badan_beruniform', order: 1, hasPerlembagaan: true, authorUid: 'attacker1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Self-assigned admin role on user profile create',
    operation: 'create',
    path: '/users/user123',
    auth: { uid: 'user123', email: 'guru@example.com', email_verified: true },
    payload: { uid: 'user123', email: 'guru@example.com', displayName: 'Guru', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-user PII read on /users/{otherUid}',
    operation: 'get',
    path: '/users/otherUser',
    auth: { uid: 'user123', email: 'guru@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow field injection on unit create',
    operation: 'create',
    path: '/units/unit_shadow',
    auth: { uid: 'admin1', email: 'unitkokusmkm@gmail.com', email_verified: true },
    payload: { schoolId: 'smk-mergong', name: 'Unit', category: 'kelab_persatuan', order: 1, hasPerlembagaan: true, authorUid: 'admin1', isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow update adding disallowed field',
    operation: 'update',
    path: '/units/kadet_polis',
    auth: { uid: 'admin1', email: 'unitkokusmkm@gmail.com', email_verified: true },
    payload: { name: 'Kadet Polis Updated', hackedFlag: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Forged authorUid on OPR creation',
    operation: 'create',
    path: '/unitOprs/opr_spoof',
    auth: { uid: 'staff1', email: 'staff1@smkmergong.edu.my', email_verified: true },
    payload: { authorUid: 'someone_else', unitId: 'kadet_polis', year: 2026 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: '/unitMeetings/m1',
    auth: { uid: 'admin1', email: 'unitkokusmkm@gmail.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Invalid document ID poisoning',
    operation: 'create',
    path: '/units/invalid..id$$',
    auth: { uid: 'admin1', email: 'unitkokusmkm@gmail.com', email_verified: true },
    payload: { schoolId: 'smk-mergong', name: 'Bad' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Perlembagaan created for Rumah Sukan unit',
    operation: 'create',
    path: '/unitConstitutions/rumah_merah_2026',
    auth: { uid: 'admin1', email: 'unitkokusmkm@gmail.com', email_verified: true },
    payload: { schoolId: 'smk-mergong', unitId: 'rumah_merah', year: 2026 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Orphaned plan referencing non-existent unitId',
    operation: 'create',
    path: '/unitPlans/plan_orphan',
    auth: { uid: 'admin1', email: 'unitkokusmkm@gmail.com', email_verified: true },
    payload: { schoolId: 'smk-mergong', unitId: 'missing_unit_999', year: 2026 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Non-staff authenticated user listing students',
    operation: 'list',
    path: '/unitStudents',
    auth: { uid: 'outsider1', email: 'outsider@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
