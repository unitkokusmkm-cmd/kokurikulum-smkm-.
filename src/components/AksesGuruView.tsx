import { useEffect, useState } from 'react';
import { CheckCircle2, UserCheck, UserX, RefreshCw } from 'lucide-react';
import {
  approveStaffRequest,
  fetchStaffAndRequests,
  updateStaffStatus,
} from '../services/firestoreService';
import type { AccessRequest, StaffMember } from '../types';

interface AksesGuruViewProps {
  adminUid: string;
}

export function AksesGuruView({ adminUid }: AksesGuruViewProps) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetchStaffAndRequests();
      setStaff(res.staff);
      setRequests(res.requests);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleApprove = async (req: AccessRequest) => {
    setBusyId(req.uid);
    try {
      await approveStaffRequest(req, adminUid);
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleStaff = async (member: StaffMember) => {
    setBusyId(member.uid);
    try {
      await updateStaffStatus(
        member,
        member.status === 'active' ? 'revoked' : 'active',
        adminUid
      );
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Pengurusan Akses Guru Kokurikulum
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Luluskan permohonan guru penasihat untuk mengemaskini unit, kehadiran dan rekod PAJSK.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 bg-white text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Semula</span>
        </button>
      </div>

      {/* Pending Requests */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Permohonan Menunggu Pengesahan ({pendingRequests.length})
        </h3>
        {pendingRequests.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
            Tiada permohonan baharu pada masa ini.
          </div>
        ) : (
          <div className="space-y-3">
            {pendingRequests.map((req) => (
              <div
                key={req.uid}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {req.displayName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {req.email} · {req.jawatan}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === req.uid}
                  onClick={() => void handleApprove(req)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Luluskan Akses</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active & Revoked Staff */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Senarai Guru Berdaftar ({staff.length})
        </h3>
        {staff.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
            Belum ada akaun guru tambahan didaftarkan.
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Nama Guru</th>
                  <th className="py-3 px-4">E-mel</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {staff.map((m) => (
                  <tr key={m.uid}>
                    <td className="py-3 px-4 font-medium text-slate-900">{m.displayName}</td>
                    <td className="py-3 px-4 text-slate-600">{m.email}</td>
                    <td className="py-3 px-4">
                      <span
                        className={
                          m.status === 'active'
                            ? 'text-emerald-700 font-medium'
                            : 'text-red-600 font-medium'
                        }
                      >
                        {m.status === 'active' ? 'Aktif' : 'Disekat'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={busyId === m.uid}
                        onClick={() => void handleToggleStaff(m)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        {m.status === 'active' ? (
                          <>
                            <UserX className="w-3.5 h-3.5 text-red-600" />
                            <span>Sekat Akses</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Aktifkan</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
