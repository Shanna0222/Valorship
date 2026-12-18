/* Calm & Clear UI: parent settings panel, Now/Next/Done visual schedule,
   break button + gentle timer, and sensory break cards. */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  getCalmClear, setCalmClear, type CalmClearSettings,
} from '../lib/calmClear';

const TOGGLES: { key: keyof CalmClearSettings; label: string; hint: string }[] = [
  { key: 'visualSchedule', label: 'Visual schedule', hint: 'Shows Now → Next → Done so the day is predictable.' },
  { key: 'twoChoices', label: 'Choice of 2 subjects', hint: 'Offer two subjects to pick from first, instead of the whole list.' },
  { key: 'simpleInstructions', label: 'Simple step-by-step instructions', hint: 'A short, literal “First… Then… Last…” list at the top of each lesson.' },
  { key: 'breakButton', label: 'Break button & timer', hint: 'An always-visible button for a timed break. Taking a break is always okay.' },
  { key: 'sensoryCards', label: 'Sensory break cards', hint: 'Picture cards for break ideas: stretch, water, quiet corner, deep breaths.' },
  { key: 'reduceAnimations', label: 'Reduce animations', hint: 'Stops moving and fading effects.' },
  { key: 'largerText', label: 'Larger text', hint: 'Bigger, easier-to-read words.' },
  { key: 'calmColors', label: 'Calm, high-contrast colors', hint: 'Strong dark text on soft backgrounds, less glare and sparkle.' },
  { key: 'hideStreaks', label: 'No streak pressure', hint: 'Hides day-streak counters. Learning still counts every day.' },
];

/** Parent-only panel (Students page): turn Calm & Clear on per student. */
export function CalmClearParentPanel({ studentId, firstName }: { studentId: string; firstName: string }) {
  const [s, setS] = useState<CalmClearSettings>(() => getCalmClear(studentId));
  useEffect(() => { setS(getCalmClear(studentId)); }, [studentId]);
  const update = (patch: Partial<CalmClearSettings>) => {
    const next = { ...s, ...patch }; setS(next); setCalmClear(studentId, next);
  };
  return (
    <div className="mt-5 rounded-3xl border-2 border-teal-200 bg-teal-50/60 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[200px] flex-1">
          <p className="font-display text-lg font-semibold text-navy-900">🌿 Calm &amp; Clear mode</p>
          <p className="mt-0.5 text-sm leading-relaxed text-navy-600">
            A calmer, more predictable way to learn for {firstName} — clear steps,
            easy breaks, less noise on screen. You choose what helps; nothing
            labels your child, and you can change it anytime.
          </p>
        </div>
        <button
          type="button" role="switch" aria-checked={s.enabled}
          aria-label={`Calm and Clear mode for ${firstName}`}
          onClick={() => update({ enabled: !s.enabled })}
          className={`min-h-[52px] rounded-full px-6 py-3 text-base font-bold transition ${
            s.enabled ? 'bg-teal-600 text-white shadow' : 'border-2 border-teal-300 bg-white text-teal-800'}`}
        >
          {s.enabled ? '✓ On for ' + firstName : 'Turn on'}
        </button>
      </div>
      {s.enabled && (
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {TOGGLES.map((t) => (
            <label key={t.key} className="flex cursor-pointer items-start gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-teal-100">
              <input
                type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-teal-600"
                checked={Boolean(s[t.key])}
                onChange={(e) => update({ [t.key]: e.target.checked } as Partial<CalmClearSettings>)}
              />
              <span>
                <span className="block text-[15px] font-bold text-navy-900">{t.label}</span>
                <span className="block text-[13px] leading-snug text-navy-500">{t.hint}</span>
              </span>
            </label>
          ))}
          <label className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-teal-100">
            <span className="flex-1">
              <span className="block text-[15px] font-bold text-navy-900">Break length</span>
              <span className="block text-[13px] text-navy-500">Minutes on the break timer.</span>
            </span>
            <select
              className="input w-24" value={s.breakMinutes} aria-label="Break length in minutes"
              onChange={(e) => update({ breakMinutes: Number(e.target.value) })}
            >
              {[1, 2, 3, 5, 10].map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
        </div>
      )}
    </div>
  );
}

/** Predictable Now → Next → Done schedule. */
export function VisualSchedule({ now, next, done }: {
  now?: string | null; next?: string | null; done: string[];
}) {
  const box = 'flex-1 rounded-3xl border-2 px-4 py-3.5 text-center';
  return (
    <section aria-label="My schedule" className="mt-5 rounded-3xl border-2 border-teal-200 bg-white p-4">
      <h2 className="text-center font-display text-lg font-semibold text-navy-900">My schedule</h2>
      <div className="mt-3 flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-center">
        <div className={`${box} border-teal-500 bg-teal-50`}>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-teal-700">▶ Now</p>
          <p className="mt-1 text-[17px] font-bold leading-snug text-navy-900">{now ?? 'All finished 🎉'}</p>
        </div>
        <span aria-hidden="true" className="text-center text-xl text-teal-600">→</span>
        <div className={`${box} border-navy-200 bg-cream-50`}>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-navy-500">Next</p>
          <p className="mt-1 text-[17px] font-bold leading-snug text-navy-900">{next ?? 'Break time'}</p>
        </div>
        <span aria-hidden="true" className="text-center text-xl text-teal-600">→</span>
        <div className={`${box} border-emerald-200 bg-emerald-50/70`}>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-700">✓ Done</p>
          <p className="mt-1 text-[15px] font-semibold leading-snug text-navy-800">
            {done.length ? done.join(' · ') : 'Nothing yet — that is okay'}
          </p>
        </div>
      </div>
    </section>
  );
}

const BREAK_CARDS = [
  { emoji: '🧘', label: 'Stretch', text: 'Reach up high. Touch your toes.' },
  { emoji: '💧', label: 'Drink water', text: 'Take slow sips of water.' },
  { emoji: '🌬️', label: 'Deep breaths', text: 'Breathe in slow. Breathe out slow. Three times.' },
  { emoji: '🤫', label: 'Quiet corner', text: 'Sit somewhere quiet. Rest your eyes.' },
  { emoji: '🚶', label: 'Walk around', text: 'Walk to the door and back.' },
  { emoji: '🖐️', label: 'Squeeze & shake', text: 'Squeeze your hands tight. Shake them out.' },
];

export function SensoryBreakCards() {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div>
      <p className="text-center text-[16px] font-semibold text-navy-800">Pick one break idea:</p>
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {BREAK_CARDS.map((c, i) => (
          <button key={c.label} type="button" aria-pressed={picked === i}
            onClick={() => setPicked(i)}
            className={`rounded-3xl border-2 px-3 py-4 text-center transition ${
              picked === i ? 'border-teal-600 bg-teal-50' : 'border-navy-100 bg-white hover:border-teal-300'}`}>
            <span className="text-4xl" aria-hidden="true">{c.emoji}</span>
            <span className="mt-1 block text-[15px] font-bold text-navy-900">{c.label}</span>
          </button>
        ))}
      </div>
      {picked !== null && (
        <p className="mt-3 rounded-2xl bg-teal-50 px-4 py-3 text-center text-[17px] font-semibold text-navy-900" role="status">
          {BREAK_CARDS[picked].text}
        </p>
      )}
    </div>
  );
}

/** Always-available break button with a gentle countdown (no alarm). */
export function BreakButton({ minutes, showCards }: { minutes: number; showCards: boolean }) {
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(minutes * 60);
  const timer = useRef<number | null>(null);
  const stop = () => { if (timer.current) window.clearInterval(timer.current); timer.current = null; };
  useEffect(() => () => stop(), []);
  const start = () => {
    setOpen(true); setLeft(minutes * 60); stop();
    timer.current = window.setInterval(() => setLeft((v) => {
      if (v <= 1) { stop(); return 0; } return v - 1;
    }), 1000);
  };
  const close = () => { stop(); setOpen(false); };
  const mm = Math.floor(left / 60); const ss = String(left % 60).padStart(2, '0');
  return (
    <>
      <button type="button" onClick={start}
        className="min-h-[52px] rounded-full border-2 border-teal-600 bg-white px-6 py-3 text-[16px] font-bold text-teal-800">
        🌿 I need a break
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-navy-950/60 p-4" role="dialog" aria-modal="true" aria-label="Break time">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-4xl bg-white p-6 shadow-lift">
            <h2 className="text-center font-display text-3xl font-semibold text-navy-900">Break time 🌿</h2>
            <p className="mt-1 text-center text-[16px] text-navy-600">
              Your work is saved. Rest now. Come back when you are ready.
            </p>
            <p className="mt-4 text-center font-display text-6xl font-bold tabular-nums text-teal-700" aria-live="off">
              {mm}:{ss}
            </p>
            <p className="text-center text-sm font-semibold text-navy-500" role="status">
              {left === 0 ? 'Break finished. You can come back now, or rest a little more.' : 'The timer counts down quietly. No alarm.'}
            </p>
            {showCards && <div className="mt-5"><SensoryBreakCards /></div>}
            <button type="button" onClick={close}
              className="btn-primary mt-6 min-h-[56px] w-full justify-center text-lg">
              I am ready to learn again
            </button>
          </div>
        </div>, document.body)}
    </>
  );
}
