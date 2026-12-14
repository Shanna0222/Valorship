import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/* ---------------------------------------------------------------------------
   Shared Valorship UI: brand mark, icons, page headers, empty states.
   Inline SVG only — no external images, no icon packages.
--------------------------------------------------------------------------- */

export function ShieldMark({ className = 'h-11 w-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Valorship shield">
      <defs>
        <linearGradient id="valor-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6ead0" />
          <stop offset="0.45" stopColor="#e0b968" />
          <stop offset="1" stopColor="#a8741a" />
        </linearGradient>
        <linearGradient id="valor-navy" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#183154" />
          <stop offset="1" stopColor="#060f22" />
        </linearGradient>
      </defs>
      <path
        fill="url(#valor-navy)"
        stroke="url(#valor-gold)"
        strokeWidth="1.6"
        d="M24 2.5 41.5 8v14c0 10.8-7.3 19.2-17.5 23.5C13.8 41.2 6.5 32.8 6.5 22V8Z"
      />
      <path
        fill="none"
        stroke="url(#valor-gold)"
        strokeWidth="1"
        opacity="0.65"
        d="M24 6.8 37.5 11v11c0 8.5-5.5 15.3-13.5 19.2C16 37.3 10.5 30.5 10.5 22V11Z"
      />
      <path fill="url(#valor-gold)" d="M16.4 14.5h5.4l3.3 11.8 3.3-11.8h5.4l-6.4 17.4h-4.6Z" />
      <circle cx="24" cy="10.6" r="1.15" fill="#ecd39c" />
    </svg>
  );
}

export function Wordmark({
  tone = 'dark',
  size = 'text-[1.7rem]',
}: {
  tone?: 'dark' | 'light';
  size?: string;
}) {
  return (
    <span className={`font-display font-semibold tracking-tight ${size} ${tone === 'light' ? 'text-white' : 'text-navy-900'}`}>
      Valor<span className="gold-text">ship</span>
    </span>
  );
}

type IconProps = { className?: string };

function base(path: ReactNode) {
  return function Icon({ className = 'h-5 w-5' }: IconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        {path}
      </svg>
    );
  };
}

export const IconHome = base(
  <>
    <path d="m3 10.5 9-7.5 9 7.5" />
    <path d="M5 9.5V21h14V9.5" />
    <path d="M9.5 21v-6h5v6" />
  </>,
);

export const IconStudents = base(
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5" />
    <path d="M16 5.2a3.5 3.5 0 0 1 0 5.9M17.8 15.4c2 .7 3.3 2.2 3.8 4.6" />
  </>,
);

export const IconCalendar = base(
  <>
    <rect x="3" y="5" width="18" height="16" rx="2.5" />
    <path d="M3 10h18M8 3v4M16 3v4" />
    <path d="m9 16 2 2 4-4.5" />
  </>,
);

export const IconGradebook = base(
  <>
    <path d="M5 3.5h13.5A1.5 1.5 0 0 1 20 5v14a1.5 1.5 0 0 1-1.5 1.5H5Z" />
    <path d="M5 3.5V20.5M9 8h7M9 12h5" />
    <path d="m14.5 16.5 1.4 1.4 2.6-3" />
  </>,
);

export const IconSkills = base(
  <>
    <path d="M12 3.5 14 8l4.8.6-3.5 3.3 1 4.8L12 14.3l-4.3 2.4 1-4.8L5.2 8.6 10 8Z" />
    <path d="M5 20.5c2.2 1 4.5 1.5 7 1.5s4.8-.5 7-1.5" />
  </>,
);

export const IconReports = base(
  <>
    <path d="M6 20.5h13M6 20.5v-17" />
    <path d="M10 16.5v-5M14 16.5V8M18 16.5v-8" />
  </>,
);

export const IconTeacher = base(
  <>
    <path d="M12 4.5 2.5 9 12 13.5 21.5 9Z" />
    <path d="M6.5 11.2V16c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3v-4.8" />
    <path d="M21.5 9v5" />
  </>,
);

export const IconCheck = base(<path d="m4.5 12.5 5 5 10-11" />);

export const IconArrowRight = base(
  <>
    <path d="M4 12h15M13.5 5.5 20 12l-6.5 6.5" />
  </>,
);

export const IconPlus = base(<path d="M12 5v14M5 12h14" />);

export const IconPrinter = base(
  <>
    <path d="M7 8V3.5h10V8" />
    <rect x="3.5" y="8" width="17" height="8" rx="2" />
    <path d="M7 13.5h10v7H7Z" />
  </>,
);

export const IconSparkle = base(
  <path d="M12 3.5c.7 4.8 2.7 6.8 7.5 7.5-4.8.7-6.8 2.7-7.5 7.5-.7-4.8-2.7-6.8-7.5-7.5C9.3 10.3 11.3 8.3 12 3.5Z" />,
);

export const IconBook = base(
  <>
    <path d="M12 6c-1.8-1.6-4.3-2.3-8-2.3v14.6c3.7 0 6.2.7 8 2.3 1.8-1.6 4.3-2.3 8-2.3V3.7c-3.7 0-6.2.7-8 2.3Z" />
    <path d="M12 6v14.6" />
  </>,
);

export const IconSpeaker = base(
  <>
    <path d="M4 9.5v5h3.5L12 19V5L7.5 9.5H4Z" />
    <path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.2 6.8a7.4 7.4 0 0 1 0 10.4" />
  </>,
);

export const IconStop = base(
  <>
    <rect x="6" y="6" width="12" height="12" rx="2.5" />
  </>,
);

export const IconHeart = base(
  <path d="M12 20.3S4 15.6 4 9.9A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.9c0 5.7-8 10.4-8 10.4Z" />,
);

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="animate-fade-up flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="page-eyebrow">{eyebrow}</p>
        <h1 className="page-title mt-1.5">{title}</h1>
        <p className="page-subtitle">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  actionTo,
  actionLabel,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  actionTo?: string;
  actionLabel?: string;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-gold-100 to-gold-50 text-gold-600 ring-1 ring-gold-200">
        {icon}
      </div>
      <h3 className="mt-5 font-display text-xl font-semibold text-navy-900">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-navy-600">{children}</p>
      {actionTo && actionLabel && (
        <Link to={actionTo} className="btn-primary btn-sm mt-6">
          {actionLabel}
          <IconArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

const AVATAR_GRADIENTS = [
  'from-royal-600 to-navy-800',
  'from-gold-500 to-gold-700',
  'from-teal-600 to-navy-800',
  'from-purple-700 to-royal-800',
  'from-rose-500 to-gold-700',
];

export function Avatar({
  firstName,
  lastName,
  size = 'h-11 w-11 text-sm',
}: {
  firstName: string;
  lastName: string;
  size?: string;
}) {
  const seed = (firstName.charCodeAt(0) || 0) + (lastName.charCodeAt(0) || 0);
  const gradient = AVATAR_GRADIENTS[seed % AVATAR_GRADIENTS.length];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-display font-bold text-white shadow-soft ring-2 ring-white ${gradient} ${size}`}
      aria-hidden="true"
    >
      {(firstName[0] ?? '').toUpperCase()}
      {(lastName[0] ?? '').toUpperCase()}
    </span>
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <ShieldMark className="h-14 w-14 animate-soft-pulse" />
      <p className="mt-4 text-sm font-semibold tracking-wide text-navy-500">{label}</p>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   Reward Worlds shared bits: nav icon, gold coin, celebration toast.
--------------------------------------------------------------------------- */

export const IconRewards = base(
  <>
    <path d="M12 3.5 14 8l4.8.6-3.5 3.3 1 4.8L12 14.3l-4.3 2.4 1-4.8L5.2 8.6 10 8Z" />
    <circle cx="12" cy="19.5" r="2.3" />
  </>,
);

/** A shiny gold Valor Coin with a V, drawn in SVG. */
export function ValorCoin({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Valor Coin">
      <defs>
        <radialGradient id="coin-face" cx="0.35" cy="0.3" r="0.95">
          <stop offset="0" stopColor="#fdf3d3" />
          <stop offset="0.45" stopColor="#f0d79a" />
          <stop offset="0.8" stopColor="#d3a13d" />
          <stop offset="1" stopColor="#a8741a" />
        </radialGradient>
      </defs>
      <circle cx="24" cy="24" r="21.5" fill="url(#coin-face)" stroke="#855a17" strokeWidth="1.6" />
      <circle cx="24" cy="24" r="17" fill="none" stroke="#fff7dd" strokeWidth="1.4" opacity="0.85" />
      <circle cx="24" cy="24" r="17" fill="none" stroke="#a8741a" strokeWidth="0.8" strokeDasharray="2.5 3" opacity="0.7" />
      <path fill="#855a17" d="M15.5 15h5.2l3.3 11.4L27.3 15h5.2l-6.2 17h-4.6Z" />
      <ellipse cx="17" cy="13" rx="6" ry="3.4" fill="#ffffff" opacity="0.5" transform="rotate(-24 17 13)" />
    </svg>
  );
}

/** Fixed celebration toast shown when Valor Coins are earned. */
export function CoinToast({
  amount,
  message,
}: {
  amount: number;
  message: string;
}) {
  return (
    <div
      role="status"
      className="animate-toast-rise no-print fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3.5 rounded-full border border-gold-200 bg-navy-950/95 py-2.5 pl-3 pr-6 text-white shadow-lift backdrop-blur"
    >
      <span className="animate-coin-pop relative inline-flex overflow-hidden rounded-full">
        <ValorCoin className="h-11 w-11" />
      </span>
      <span>
        <span className="block font-display text-lg font-bold leading-tight text-gold-200">
          +{amount} Valor Coins!
        </span>
        <span className="block text-xs font-medium text-navy-100">{message}</span>
      </span>
    </div>
  );
}
