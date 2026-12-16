import { IconCheck } from '../ui';
import type { AutosaveStatus } from '../../lib/autosave';

/**
 * "Saved ✓" pill — shown ONLY when the write was verified in storage.
 * If saving failed (or drawings had to be dropped to fit), say so plainly
 * instead of promising a refresh is safe when it is not.
 */
export default function SavedIndicator({
  restored = false,
  status = 'saved',
}: {
  restored?: boolean;
  status?: AutosaveStatus;
}) {
  if (status === 'failed') {
    return (
      <span
        className="pill bg-red-50 font-semibold text-red-700 ring-red-300"
        role="alert"
        title="This device could not save the answers. Do not refresh — tell your parent."
      >
        ⚠ Not saved — don&apos;t refresh, tell your parent
      </span>
    );
  }
  if (status === 'saved-without-drawings') {
    return (
      <span
        className="pill bg-amber-50 font-semibold text-amber-800 ring-amber-300"
        role="status"
        title="Answers are saved on this device. Drawing pictures could not fit in storage."
      >
        Answers saved ✓ (drawing not saved)
      </span>
    );
  }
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
