/* ---------------------------------------------------------------------------
   📝 Notepad — typed scratch work for workbook practice, all grades.
   Lined paper look, big readable type. Text autosaves with the workbook
   session (per student + skill + question) and, when non-empty, is sent
   with the submitted answer so the parent can see the student's work —
   same path as drawings sent with answers.
--------------------------------------------------------------------------- */

interface NotepadProps {
  value: string;
  onChange: (text: string) => void;
  onClear: () => void;
  /** Copy the notepad text into the answer box (typed-answer questions). */
  onUseAsAnswer?: () => void;
  questionNumber: number;
}

export default function Notepad({
  value,
  onChange,
  onClear,
  onUseAsAnswer,
  questionNumber,
}: NotepadProps) {
  const hasText = value.trim().length > 0;
  return (
    <div className="rounded-3xl border-2 border-gold-200 bg-[#fffdf6] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-display text-lg font-semibold text-navy-900">
          📝 Notepad — type your work
        </p>
        <span className="pill bg-gold-50 text-gold-700 ring-gold-300">
          Question {questionNumber}
        </span>
      </div>
      <p className="mt-1 text-[15px] leading-relaxed text-navy-600">
        Work it out here by typing. Your notepad saves by itself, and when you
        submit your answer, this page is sent with it so your parent can see
        your work.
      </p>
      <label className="sr-only" htmlFor="workbook-notepad">
        Notepad for question {questionNumber} — type your work or answer
      </label>
      <textarea
        id="workbook-notepad"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={7}
        autoComplete="off"
        autoCapitalize="sentences"
        spellCheck
        placeholder={'Type here…\nExample:\n24 ÷ 4 = 6\nbecause 4 × 6 = 24'}
        className="mt-3 w-full resize-y rounded-2xl border border-navy-100 px-5 py-3 text-xl leading-[2.25rem] text-navy-900 shadow-inner outline-none focus:border-gold-400 focus:ring-4 focus:ring-gold-200"
        style={{
          // Ruled notebook lines + red margin line.
          backgroundColor: '#fffef9',
          backgroundImage:
            'linear-gradient(to right, transparent 0, transparent 2.6rem, rgba(225,29,72,0.35) 2.6rem, rgba(225,29,72,0.35) calc(2.6rem + 2px), transparent calc(2.6rem + 2px)), repeating-linear-gradient(to bottom, transparent 0, transparent calc(2.25rem - 2px), rgba(59,90,160,0.28) calc(2.25rem - 2px), rgba(59,90,160,0.28) 2.25rem)',
          backgroundPosition: '0 0.35rem',
          paddingLeft: '3.4rem',
          minHeight: '12rem',
        }}
      />
      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        {onUseAsAnswer && (
          <button
            type="button"
            onClick={onUseAsAnswer}
            disabled={!hasText}
            className="btn-primary min-h-[52px] px-6 py-3 text-base disabled:shadow-none"
          >
            Use notepad as my answer
          </button>
        )}
        <button
          type="button"
          onClick={onClear}
          disabled={!hasText}
          className="btn-ghost min-h-[52px] px-6 py-3 text-base disabled:opacity-50"
        >
          Clear notepad
        </button>
        <span className="text-sm font-semibold text-navy-500" role="status">
          {hasText
            ? '✓ Saved — will send with your answer'
            : 'Nothing typed yet'}
        </span>
      </div>
    </div>
  );
}
