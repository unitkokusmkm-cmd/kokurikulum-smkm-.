import { useState } from 'react';

const CREST_IMAGE_PATH = '/assets/aistudio/LENCANA_SEKOLAH_SMKM_fb759fbf.jpeg';

export function SchoolCrest({ className = 'w-9 h-9' }: { className?: string }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <circle cx="24" cy="24" r="22" fill="#F5C400" stroke="#0B3B8C" strokeWidth="3" />
        <path
          d="M24 10V36M16 24H32"
          stroke="#C8102E"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <img
      src={CREST_IMAGE_PATH}
      alt="Lencana Sekolah Menengah Kebangsaan Mergong"
      onError={() => setImgFailed(true)}
      className={`${className} rounded-full object-contain bg-white border border-slate-200 p-0.5`}
    />
  );
}
