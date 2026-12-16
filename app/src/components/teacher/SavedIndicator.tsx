import { IconCheck } from '../ui';

/**
 * Small "Saved ✓" pill shown near practice/test questions so the student
 * and parent can see answers are autosaved and safe to refresh.
 * `restored` shows the welcome-back wording right after a restore.
 */
export default function SavedIndicator({ restored = false }: { restored?: boolean }) {
  return (
    <span
      className="pill bg-emerald-50 text-emerald-700 ring-emerald-200"
      role="status"
      aria-label={
        restored
          ? 'Your saved answers were restored right where you left off'
          : 'Answers save automatically — safe to refresh'
      }
      title="Answers save automatically on this device — safe to refresh"
    >
      <IconCheck className="h-3.5 w-3.5" />
      {restored ? 'Welcome back — answers restored ✓' : 'Saved ✓'}
    </span>
  );
}
