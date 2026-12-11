type P = { className?: string };
const base = (className?: string) => ({
  className: className || 'h-5 w-5',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});

export const Mic = ({ className }: P) => (
  <svg {...base(className)}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
);
export const MicOff = ({ className }: P) => (
  <svg {...base(className)}><path d="M15 9.3V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 4.6 2.5M5 11a7 7 0 0 0 11.4 5.4M19 11a7 7 0 0 1-.6 2.8M12 18v3M3 3l18 18" /></svg>
);
export const Cam = ({ className }: P) => (
  <svg {...base(className)}><rect x="3" y="6" width="13" height="12" rx="2.5" /><path d="m16 10 5-3v10l-5-3" /></svg>
);
export const CamOff = ({ className }: P) => (
  <svg {...base(className)}><path d="M16 16v.5a2 2 0 0 1-2 1.5H5.5A2.5 2.5 0 0 1 3 15.5v-7A2.5 2.5 0 0 1 5.5 6H6m4 0h3.5A2.5 2.5 0 0 1 16 8.5V12m0-2 5-3v10M3 3l18 18" /></svg>
);
export const PhoneOff = ({ className }: P) => (
  <svg {...base(className)}><path d="M4.5 14.5c4.4-4 10.6-4 15 0l-1.8 2.3a1 1 0 0 1-1.3.2l-2-1.2a1 1 0 0 1-.5-1v-1.3a10 10 0 0 0-3.8 0v1.3a1 1 0 0 1-.5 1l-2 1.2a1 1 0 0 1-1.3-.2z" /></svg>
);
export const Phone = ({ className }: P) => (
  <svg {...base(className)}><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7A2 2 0 0 1 22 16.9z" /></svg>
);
export const VolumeOn = ({ className }: P) => (
  <svg {...base(className)}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /></svg>
);
export const VolumeOff = ({ className }: P) => (
  <svg {...base(className)}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="m22 9-6 6M16 9l6 6" /></svg>
);
export const Users = ({ className }: P) => (
  <svg {...base(className)}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
);
export const UserPlus = ({ className }: P) => (
  <svg {...base(className)}><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6" /></svg>
);
export const Handback = ({ className }: P) => (
  <svg {...base(className)}><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>
);
export const Send = ({ className }: P) => (
  <svg {...base(className)}><path d="M5 12h13M13 6l6 6-6 6" /></svg>
);
export const Eye = ({ className }: P) => (
  <svg {...base(className)}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
);
export const EyeOff = ({ className }: P) => (
  <svg {...base(className)}><path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.8M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" /></svg>
);
export const Lock = ({ className }: P) => (
  <svg {...base(className)}><rect x="4" y="10" width="16" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
);
export const UserIcon = ({ className }: P) => (
  <svg {...base(className)}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
);
export const Calendar = ({ className }: P) => (
  <svg {...base(className)}><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
);
export const Spark = ({ className }: P) => (
  <svg {...base(className)}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></svg>
);
export const Monitor = ({ className }: P) => (
  <svg {...base(className)}><rect x="2" y="4" width="20" height="13" rx="2.5" /><path d="M8 21h8M12 17v4" /></svg>
);
export const Shield = ({ className }: P) => (
  <svg {...base(className)}><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>
);
export const Logo = ({ className }: P) => (
  <div className={`grid place-items-center rounded-xl bg-gradient-to-br from-violet-500 via-indigo-500 to-fuchsia-500 font-bold text-white shadow-lg shadow-violet-900/40 ${className || 'h-9 w-9 text-base'}`}>
    M
  </div>
);
export const Grid = ({ className }: P) => (
  <svg {...base(className)}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
);
export const LinkIcon = ({ className }: P) => (
  <svg {...base(className)}><path d="M10 13a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.7-1.7" /></svg>
);
export const LinkPlus = ({ className }: P) => (
  <svg {...base(className)}><path d="M9 15 15 9" /><path d="M11 6.5 12.5 5a4.2 4.2 0 0 1 6 6L17 12.5" /><path d="M13 17.5 11.5 19a4.2 4.2 0 0 1-6-6L7 11.5" /><path d="M19 17v4M17 19h4" /></svg>
);
export const Headset = ({ className }: P) => (
  <svg {...base(className)}><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><rect x="3" y="14" width="4" height="6" rx="1.5" /><rect x="17" y="14" width="4" height="6" rx="1.5" /></svg>
);
export const FileText = ({ className }: P) => (
  <svg {...base(className)}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>
);
export const Globe = ({ className }: P) => (
  <svg {...base(className)}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z" /></svg>
);
export const CheckCircle = ({ className }: P) => (
  <svg {...base(className)}><circle cx="12" cy="12" r="9" /><path d="m8.5 12 2.5 2.5 4.5-5" /></svg>
);
export const Plus = ({ className }: P) => (
  <svg {...base(className)}><path d="M12 5v14M5 12h14" /></svg>
);
export const ArrowRight = ({ className }: P) => (
  <svg {...base(className)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
export const Search = ({ className }: P) => (
  <svg {...base(className)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
);
export const LogOut = ({ className }: P) => (
  <svg {...base(className)}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></svg>
);
export const ArrowLeft = ({ className }: P) => (
  <svg {...base(className)}><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
);
