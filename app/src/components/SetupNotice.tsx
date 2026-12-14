import { SUPABASE_SETUP_MESSAGE } from '../lib/supabaseClient';

export default function SetupNotice() {
  return (
    <div className="rounded-xl border border-gold-300 bg-gold-50 p-5 text-navy-800">
      <h2 className="font-serif text-lg font-bold">Almost there — connect Supabase</h2>
      <p className="mt-2 text-sm leading-relaxed">{SUPABASE_SETUP_MESSAGE}</p>
    </div>
  );
}
