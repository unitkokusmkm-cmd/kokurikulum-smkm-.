# Security Specification — Dashboard Unit Kokurikulum SMK Mergong

## 1. Data Invariants
1. **Public Viewer & Owner-Only Write**: School Kokurikulum dashboard collections (`units`, `unitConstitutions`, `unitMeetings`, `unitCommittees`, `unitPlans`, `unitStudents`, `unitOprs`, `achievements`, `orgMembers`, `pajskRecords`, `circulars`) are publicly readable (`schoolId == 'smk-mergong'`) without authentication so visitors can view the dashboard freely. All `create`, `update`, and `delete` operations are strictly restricted to the verified Owner (`request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'unitkokusmkm@gmail.com'` or `/admins/{uid}`).
2. **PII Isolation**: User profile documents in `/users/{userId}` and `/admins/{uid}` remain strictly private (`isOwner(userId) || isAdmin()`). Non-admin users cannot self-assign `role: 'admin'`.
3. **Referential & Boundary Integrity**:
   - All Kokurikulum records must belong to `schoolId == 'smk-mergong'` and `year in [2026, 2027]`.
   - Unit-scoped documents must reference a valid `unitId` that exists in `/units/{unitId}`.
   - Perlembagaan (`unitConstitutions`) cannot be created for `rumah_sukan` units (`hasPerlembagaan == true`).
4. **Immutability & Temporal Integrity**:
   - `createdAt` must equal `request.time` on `create` and remain unchanged on `update`.
   - `updatedAt` must equal `request.time` on `create` and `update`.
   - `authorUid` must equal `request.auth.uid` on `create` and remain unchanged on `update`.
5. **Path ID & Payload Bounds**: Document IDs match `^[a-zA-Z0-9_-]{1,128}$`, strings enforce strict `.size()` bounds, and writes enforce `keys().hasAll(...)`, `keys().hasOnly(...)`, and `affectedKeys().hasOnly(...)`.
