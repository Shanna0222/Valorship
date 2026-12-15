import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStudentContext } from '../context/StudentContext';
import { Avatar, IconPlus } from './ui';

/**
 * Global student switcher for the top bar. Shows the current student
 * (avatar, name, grade) and a big tap-friendly list to switch, plus an
 * Add student shortcut. Selection is shared app-wide via StudentContext.
 */
export default function StudentSwitcher() {
  const { students, loading, selectedStudent, selectedStudentId, selectStudent } =
    useStudentContext();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (loading && students.length === 0) return null;

  if (students.length === 0) {
    return (
      <button
        type="button"
        onClick={() => navigate('/students', { state: { focusAddStudent: true } })}
        className="btn-primary btn-sm shrink-0"
      >
        <IconPlus className="h-4 w-4" /> Add student
      </button>
    );
  }

  const current = selectedStudent ?? students[0];

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Current student: ${current.first_name} ${current.last_name}. Tap to switch student.`}
        className="flex min-h-[52px] items-center gap-2.5 rounded-2xl border-2 border-gold-300 bg-white py-1.5 pl-1.5 pr-3 text-left shadow-soft transition hover:border-gold-400 hover:bg-gold-50 focus:outline-none focus:ring-2 focus:ring-gold-400"
      >
        <Avatar firstName={current.first_name} lastName={current.last_name} size="h-10 w-10 text-sm" />
        <span className="min-w-0">
          <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-gold-700">
            Student
          </span>
          <span className="block max-w-[130px] truncate text-sm font-bold leading-tight text-navy-900 sm:max-w-[180px]">
            {current.first_name}
            <span className="hidden font-semibold text-navy-500 sm:inline">
              {' '}
              · {current.grade_level ?? 'Grade not set'}
            </span>
          </span>
        </span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-navy-500 transition-transform ${open ? 'rotate-180' : ''}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Switch student"
          className="absolute right-0 top-[calc(100%+8px)] z-30 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border border-navy-100 bg-white shadow-lift"
        >
          <p className="px-4 pb-1 pt-3.5 text-[11px] font-bold uppercase tracking-[0.16em] text-navy-400">
            Switch student
          </p>
          <ul className="max-h-[60vh] overflow-y-auto p-2">
            {students.map((s) => {
              const isCurrent = s.id === selectedStudentId;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isCurrent}
                    onClick={() => {
                      selectStudent(s.id);
                      setOpen(false);
                    }}
                    className={`flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition ${
                      isCurrent ? 'bg-gold-50 ring-1 ring-gold-300' : 'hover:bg-cream-100'
                    }`}
                  >
                    <Avatar firstName={s.first_name} lastName={s.last_name} size="h-10 w-10 text-sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-navy-900">
                        {s.first_name} {s.last_name}
                      </span>
                      <span className="block text-xs font-medium text-navy-500">
                        {s.grade_level ?? 'Grade not set'} · {s.coins ?? 0} coins
                      </span>
                    </span>
                    {isCurrent && (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-500 text-white">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="h-3.5 w-3.5"
                        >
                          <path d="m5 13 4 4L19 7" />
                        </svg>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="border-t border-navy-100 p-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/students', { state: { focusAddStudent: true } });
              }}
              className="flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-sm font-bold text-navy-800 transition hover:bg-cream-100"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gold-100 text-gold-700">
                <IconPlus className="h-5 w-5" />
              </span>
              Add student
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
