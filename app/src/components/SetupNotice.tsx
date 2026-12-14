import { SUPABASE_SETUP_MESSAGE } from '../lib/supabaseClient';
import { IconSparkle } from './ui';

export default function SetupNotice() {
  return (
    <div className="animate-fade-up relative overflow-hidden rounded-3xl border border-gold-200 bg-gradient-to-br from-gold-50 via-white to-cream-100 p-6 shadow-soft sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gold-200/40 blur-2xl"
      />
      <div className="relative flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 text-navy-950 shadow-gold">
          <IconSparkle className="h-6 w-6" />
        </span>
        <div>
          <p className="page-eyebrow">One last step</p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-navy-900">
            Almost there — connect Supabase
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-navy-700">
            {SUPABASE_SETUP_MESSAGE}
          </p>
        </div>
      </div>
    </div>
  );
}
