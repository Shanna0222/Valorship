import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconSpeaker, IconStop, IconTeacher } from '../ui';
import { isSpeechSupported, speak, stopSpeaking } from '../../lib/speech';
import {
  answerFreeText,
  askableWords,
  defineWord,
  explainAnotherWay,
  logTeacherQuestion,
  progressiveHint,
  showExample,
  type AskContext,
  type HelpAnswer,
} from '../../lib/askTeacher';

/* ---------------------------------------------------------------------------
   "🙋 Ask the Teacher" — prominent help button + kid-friendly slide-over
   panel. Works on the lesson card, workbook practice, multiplication
   practice, and the Friday Test (wording/definitions only there).
   Every interaction is logged for parent visibility.
--------------------------------------------------------------------------- */

const FLOATING_PULSE_KEY = 'valorship.askTeacherFloatingSeen.v1';

export default function AskTeacher({
  context,
  voiceURI,
  className = '',
  variant = 'inline',
}: {
  context: AskContext;
  voiceURI: string | null;
  className?: string;
  /** 'floating' = always-visible sticky button, bottom-right of the screen. */
  variant?: 'inline' | 'floating';
}) {
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState<HelpAnswer | null>(null);
  const [hintLevel, setHintLevel] = useState(0);
  const [ownQuestion, setOwnQuestion] = useState('');
  const [speaking, setSpeaking] = useState(false);
  // Gentle attention pulse the first time the floating button appears in a
  // browser session, so a student notices it without it nagging every page.
  const [pulse, setPulse] = useState(() => {
    if (variant !== 'floating') return false;
    try {
      return window.sessionStorage.getItem(FLOATING_PULSE_KEY) !== '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!pulse) return;
    try {
      window.sessionStorage.setItem(FLOATING_PULSE_KEY, '1');
    } catch {
      /* storage blocked — pulse simply won't be remembered */
    }
    const t = window.setTimeout(() => setPulse(false), 2000);
    return () => window.clearTimeout(t);
  }, [pulse]);
  const closeRef = useRef<HTMLButtonElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const inputId = useId();
  const speechSupported = isSpeechSupported();
  const isTest = context.mode === 'friday-test';

  // Fresh help state whenever the question/skill changes.
  const contextKey = `${context.mode}:${context.skill?.id ?? ''}:${context.question?.prompt ?? ''}`;
  const prevKeyRef = useRef(contextKey);
  useEffect(() => {
    if (prevKeyRef.current !== contextKey) {
      prevKeyRef.current = contextKey;
      setAnswer(null);
      setHintLevel(0);
      setOwnQuestion('');
      setOpen(false);
      stopSpeaking();
      setSpeaking(false);
    }
  }, [contextKey]);

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  // The answer renders below the options/words — scroll it into view so a
  // tap never looks like nothing happened.
  useEffect(() => {
    if (answer) answerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [answer]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePanel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const words = useMemo(() => askableWords(context), [context]);

  function closePanel() {
    stopSpeaking();
    setSpeaking(false);
    setOpen(false);
  }

  function show(next: HelpAnswer, kind: Parameters<typeof logTeacherQuestion>[1], logText: string) {
    stopSpeaking();
    setSpeaking(false);
    setAnswer(next);
    logTeacherQuestion(context, kind, logText);
  }

  function hearAnswer() {
    if (!answer) return;
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    speak(`${answer.title}. ${answer.lines.join(' ')}`, {
      voiceURI,
      onEnd: () => setSpeaking(false),
    });
  }

  function askOwn() {
    const text = ownQuestion.trim();
    if (!text) return;
    show(answerFreeText(context, text), 'free-text', text);
    setOwnQuestion('');
  }

  const optionClass =
    'min-h-[60px] rounded-3xl border-2 border-gold-300 bg-gold-50 px-5 py-3.5 text-left text-[17px] font-bold text-navy-900 transition hover:border-gold-500 hover:bg-gold-100 focus:outline-none focus:ring-4 focus:ring-gold-300';

  const button = (
      <button
        type="button"
        data-testid={variant === 'floating' ? 'ask-teacher-floating' : undefined}
        onClick={() => { stopSpeaking(); setOpen(true); }}
        aria-haspopup="dialog"
        aria-label="Ask the Teacher a question"
        className={
          variant === 'floating'
            ? `no-print fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-[60] inline-flex min-h-[64px] items-center justify-center gap-2 rounded-full border-2 border-white/80 bg-gradient-to-br from-gold-300 to-gold-500 px-6 py-3.5 text-lg font-extrabold text-navy-950 shadow-lift ring-4 ring-navy-950/10 transition hover:brightness-105 focus:outline-none focus:ring-4 focus:ring-gold-300 sm:bottom-6 sm:right-6 sm:px-7 ${pulse ? 'animate-ask-pulse' : ''} ${className}`
            : `inline-flex min-h-[56px] items-center justify-center gap-2 rounded-full bg-gradient-to-br from-gold-300 to-gold-500 px-7 py-3.5 text-lg font-bold text-navy-950 shadow-gold transition hover:brightness-105 focus:outline-none focus:ring-4 focus:ring-gold-300 ${className}`
        }
      >
        <span aria-hidden="true" className="text-2xl leading-none">🙋</span>
        Ask the Teacher
      </button>

  );
  const panel = open ? (
        <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Ask the Teacher">
          <button
            type="button"
            aria-label="Close Ask the Teacher"
            onClick={closePanel}
            className="absolute inset-0 h-full w-full cursor-default bg-navy-950/50 backdrop-blur-[2px]"
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto rounded-t-4xl bg-white shadow-lift animate-fade-up sm:inset-x-auto sm:bottom-0 sm:right-0 sm:top-0 sm:max-h-none sm:w-[480px] sm:rounded-l-4xl sm:rounded-tr-none">
            <div className="navy-panel sticky top-0 z-10 px-6 py-5 text-white">
              <div className="relative flex items-start gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 text-navy-950 shadow-gold">
                  <IconTeacher className="h-7 w-7" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-2xl font-semibold tracking-tight">
                    🙋 Ask the Teacher
                  </h2>
                  <p className="mt-0.5 text-[15px] leading-snug text-navy-100">
                    {isTest
                      ? `Hello, ${context.studentName}. During a test I can explain what the question is asking and what words mean.`
                      : `Hello, ${context.studentName}. I'm here to help you think through this. What would be useful?`}
                  </p>
                  {context.skill && (
                    <p className="mt-1.5 text-[13px] font-semibold text-gold-200">
                      {context.skill.subject} · {context.skill.name}
                    </p>
                  )}
                </div>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={closePanel}
                  aria-label="Close"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-2xl font-bold text-white ring-1 ring-white/25 transition hover:bg-white/20 focus:outline-none focus:ring-4 focus:ring-gold-300"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="px-6 py-6">
              {context.question && (
                <div className="rounded-3xl border border-navy-100 bg-cream-50 px-5 py-4">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-navy-500">
                    Your question
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap text-[17px] font-semibold leading-relaxed text-navy-900">
                    {context.question.prompt}
                  </p>
                </div>
              )}

              <div className="mt-5 grid gap-3">
                <button
                  type="button"
                  className={optionClass}
                  onClick={() =>
                    show(
                      explainAnotherWay(context),
                      'explain',
                      isTest
                        ? 'Asked to explain the test question wording'
                        : `Asked to explain ${context.skill?.name ?? 'the lesson'} another way`,
                    )
                  }
                >
                  🔄 {isTest ? 'Explain what this question is asking' : 'Explain it another way'}
                </button>

                {!isTest && (
                  <button
                    type="button"
                    className={optionClass}
                    onClick={() =>
                      show(showExample(context), 'example', `Asked for an example for ${context.skill?.name ?? 'the lesson'}`)
                    }
                  >
                    👀 Show me an example
                  </button>
                )}

                {!isTest && context.question && !context.completed && (
                  <button
                    type="button"
                    className={optionClass}
                    onClick={() => {
                      const next = Math.min(3, hintLevel + 1);
                      setHintLevel(next);
                      show(progressiveHint(context, next), 'hint', `Asked for hint ${next} on: ${context.question?.prompt ?? ''}`);
                    }}
                  >
                    💡 {hintLevel === 0 ? "I'm stuck — hint please" : hintLevel < 3 ? 'Still stuck — bigger hint' : 'One more hint'}
                  </button>
                )}
              </div>

              {words.length > 0 && (
                <div className="mt-6">
                  <h3 className="font-display text-lg font-semibold text-navy-900">
                    📖 What does this word mean?
                  </h3>
                  <p className="mt-0.5 text-sm text-navy-500">Tap a word and I will explain it.</p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    {words.map((w) => (
                      <button
                        key={w.word}
                        type="button"
                        onClick={() => show(defineWord(context, w.word), 'word', `What does "${w.word}" mean?`)}
                        className="min-h-[48px] rounded-full border-2 border-navy-100 bg-white px-5 py-2.5 text-[16px] font-bold capitalize text-navy-800 transition hover:border-gold-400 hover:bg-gold-50 focus:outline-none focus:ring-4 focus:ring-gold-300"
                      >
                        {w.word}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-6">
                <label htmlFor={inputId} className="font-display text-lg font-semibold text-navy-900">
                  ✏️ Ask your own question
                </label>
                <div className="mt-2.5 flex gap-2.5">
                  <input
                    id={inputId}
                    type="text"
                    value={ownQuestion}
                    onChange={(e) => setOwnQuestion(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') askOwn();
                    }}
                    placeholder={isTest ? 'Ask about a word…' : 'Type your question here…'}
                    autoComplete="off"
                    className="input mt-0 min-h-[56px] flex-1 rounded-3xl px-5 text-[17px]"
                  />
                  <button
                    type="button"
                    onClick={askOwn}
                    disabled={!ownQuestion.trim()}
                    className="btn-primary min-h-[56px] shrink-0 px-6 text-base disabled:opacity-50"
                  >
                    Ask
                  </button>
                </div>
              </div>

              {answer && (
                <div ref={answerRef} className="mt-6 scroll-mt-24 rounded-3xl border-2 border-emerald-200 bg-emerald-50 px-5 py-5" aria-live="polite">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-display text-xl font-semibold text-emerald-900">
                      {answer.title}
                    </h3>
                    {speechSupported && (
                      <button
                        type="button"
                        onClick={hearAnswer}
                        className="btn-navy min-h-[48px] px-5 py-2.5 text-[15px]"
                        aria-label="Hear the teacher's answer read aloud"
                      >
                        {speaking ? (
                          <>
                            <IconStop className="h-5 w-5" /> Stop voice
                          </>
                        ) : (
                          <>
                            <IconSpeaker className="h-5 w-5" /> Hear it
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {answer.lines.map((line, i) => (
                      <p key={i} className="whitespace-pre-wrap text-[17px] leading-relaxed text-emerald-950">
                        {line}
                      </p>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={closePanel}
                    className="btn-primary mt-5 min-h-[56px] w-full px-6 py-3.5 text-lg sm:w-auto"
                  >
                    Got it — back to my work
                  </button>
                </div>
              )}

              <p className="mt-5 text-center text-sm text-navy-500">
                Asking questions is smart learning, {context.studentName}. 🌟
              </p>
            </div>
          </div>
        </div>
  ) : null;

  // The PANEL always portals straight onto <body>. Inline Ask buttons live
  // inside overflow-hidden cards with entrance animations (transform fill
  // 'both') and sticky tool bars with backdrop-blur — each of those creates
  // a containing block/clip for fixed descendants, so a non-portaled panel
  // opens trapped inside the card/bar and looks like tapping did nothing.
  // The floating button portals too, so it stays pinned to the corner.
  return (
    <>
      {variant === 'floating' ? createPortal(button, document.body) : button}
      {panel ? createPortal(panel, document.body) : null}
    </>
  );
}
