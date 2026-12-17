import { useState } from 'react';
import { LogIn, ShieldCheck, Clock } from 'lucide-react';
import { SchoolCrest } from './SchoolCrest';
import {
  SCHOOL_ADDRESS,
  SCHOOL_FULL_NAME,
  SCHOOL_MOTTO,
  SCHOOL_NAME,
  SCHOOL_TAGLINE,
} from '../constants/kokurikulumData';

interface AuthGateProps {
  mode: 'unauthenticated' | 'pending_access';
  userEmail?: string | null;
  userName?: string | null;
  requestStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSubmitRequest: (jawatan: string) => Promise<void>;
  loading: boolean;
  errorMsg: string | null;
}

export function AuthGate({
  mode,
  userEmail,
  userName,
  requestStatus,
  onSignIn,
  onSignOut,
  onSubmitRequest,
  loading,
  errorMsg,
}: AuthGateProps) {
  const [jawatan, setJawatan] = useState('Guru Penasihat Kokurikulum');
  const [submitting, setSubmitting] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmitRequest(jawatan);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      {/* Crest Tri-Color Heritage Bar: Crimson Red, Gold, Royal Blue */}
      <div className="h-1.5 w-full grid grid-cols-3">
        <div className="bg-[#C8102E]" />
        <div className="bg-[#F5C400]" />
        <div className="bg-[#0B3B8C]" />
      </div>

      <div className="flex-1 flex flex-col justify-between p-6 md:p-10">
        <div className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-center gap-3.5">
            <SchoolCrest className="w-12 h-12 shrink-0" />
            <div>
              <p className="text-sm font-bold text-[#0B3B8C]">
                Unit Kokurikulum {SCHOOL_NAME}
              </p>
              <p className="text-xs text-slate-500">{SCHOOL_ADDRESS}</p>
            </div>
          </div>
          <span className="text-xs font-mono font-semibold text-[#0B3B8C] tabular-nums">
            Tahun 2026 &amp; Tahun 2027
          </span>
        </div>

        <div className="max-w-xl w-full mx-auto my-auto py-10">
          {mode === 'unauthenticated' ? (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-[#082B66] text-white px-8 py-6 flex items-center gap-5">
                <SchoolCrest className="w-16 h-16 shrink-0 border-2 border-[#F5C400]" />
                <div>
                  <p className="text-xs font-medium text-[#F5C400]">
                    {SCHOOL_MOTTO}
                  </p>
                  <h1 className="text-xl md:text-2xl font-bold tracking-tight mt-0.5">
                    Dashboard Unit Kokurikulum {SCHOOL_NAME}
                  </h1>
                  <p className="text-xs text-blue-100 mt-1">
                    {SCHOOL_TAGLINE} · Tahun 2026 dan Tahun 2027
                  </p>
                </div>
              </div>

              <div className="p-8">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#C8102E] mb-3">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Portal Pengurusan Rasmi Sekolah</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed mb-7">
                  Sistem bersepadu pengurusan struktur organisasi, empat folder unit kokurikulum, minit mesyuarat pratonton masa nyata, kehadiran murid, rekod OPR, pencapaian, PAJSK dan rujukan SPI bagi Tahun 2026 dan Tahun 2027.
                </p>

                {errorMsg && (
                  <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 bg-[#0B3B8C] text-white text-sm font-semibold rounded-lg hover:bg-[#082B66] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{loading ? 'Mengesahkan Akaun...' : 'Log Masuk dengan Akaun Google'}</span>
                </button>

                <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-slate-700">{SCHOOL_FULL_NAME}</span>
                  <span>{SCHOOL_ADDRESS}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-8 md:p-10">
              <div className="flex items-center gap-2 text-xs font-medium text-amber-700 mb-3">
                <Clock className="w-4 h-4" />
                <span>Pengesahan Akses Guru Diperlukan</span>
              </div>
              <h1 className="text-2xl font-semibold text-slate-900 mb-2">
                Akses Staf Unit Kokurikulum
              </h1>
              <p className="text-sm text-slate-600 mb-6">
                Anda sedang log masuk sebagai <span className="font-medium text-slate-900">{userName || userEmail}</span> ({userEmail}). Untuk melindungi rekod murid dan PAJSK, sila kemukakan permohonan akses kepada Pentadbir Unit Kokurikulum.
              </p>

              {requestStatus === 'pending' ? (
                <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900 mb-6">
                  Permohonan akses anda telah dihantar dan sedang menunggu pengesahan daripada Pentadbir Unit Kokurikulum ({SCHOOL_NAME}).
                </div>
              ) : requestStatus === 'rejected' ? (
                <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 mb-6">
                  Permohonan akses sebelum ini tidak diluluskan. Sila hubungi Setiausaha Kokurikulum sekolah.
                </div>
              ) : (
                <form onSubmit={handleRequest} className="space-y-4 mb-6">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Jawatan / Unit Tugas
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={jawatan}
                      onChange={(e) => setJawatan(e.target.value)}
                      placeholder="Contoh: Guru Penasihat Kadet Polis"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B8C]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full px-4 py-2.5 bg-[#0B3B8C] text-white text-sm font-medium rounded-lg hover:bg-[#082B66] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting ? 'Menghantar Permohonan...' : 'Hantar Permohonan Akses Guru'}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => void onSignOut()}
                className="w-full px-4 py-2.5 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Log Keluar &amp; Tukar Akaun
              </button>
            </div>
          )}
        </div>

        <div className="max-w-5xl w-full mx-auto border-t border-slate-200 pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>{SCHOOL_FULL_NAME} · {SCHOOL_MOTTO}</span>
          <span>Alor Setar, Kedah Darul Aman</span>
        </div>
      </div>
    </div>
  );
}
