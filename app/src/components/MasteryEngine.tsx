import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import {
  buildAgentInsights,
  buildSkillEvidence,
  learningStreak,
  prerequisiteGaps,
  summarizeMastery,
  type ConfidenceLabel,
  type SkillEvidence,
} from '../lib/mastery';
import {
  SUBJECT_META,
  type AttendanceRecord,
  type GradebookEntry,
  type PracticeSession,
  type Skill,
  type Student,
  type StudentSkill,
} from '../lib/types';
import { IconArrowRight } from './ui';

/* ---------------------------------------------------------------------------
   🧠 Mastery Engine + Valorship Intelligence cards (Dec 16 spec).
   Parent dashboard panel: what the student knows / struggles with / teach
   next, per-skill evidence (attempts, independent vs assisted, retention),
   learning streak, recommended next activities, and the rule-based agent
   cards (Parent Assistant, Curriculum Planner, Assessment Agent). The
   Learning Coach is Ask the Teacher. Everything recommends; the parent
   approves every advancement — nothing here changes a level.
--------------------------------------------------------------------------- */

const LABEL_STYLES: Record<ConfidenceLabel, string> = {
  'Not started': 'bg-navy-50 text-navy-600 ring-navy-100',
  Learning: 'bg-sky-50 text-sky-700 ring-sky-200',
  'Nearly there': 'bg-gold-50 text-gold-800 ring-gold-300',
  'Ready for parent review': 'bg-amber-100 text-amber-900 ring-amber-300',
  Mastered: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};

async function safeRows<T>(query: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  try {
    const { data, error } = await query;
    if (error || !Array.isArray(data)) return [];
    return data as T[];
  } catch {
    return [];
  }
}

function EvidenceRow({ e }: { e: SkillEvidence }) {
  return (
    <li className="rounded-2xl px-3 py-3 ring-1 ring-navy-50">
      <div className="flex flex-wrap items-center gap-2">
        <span aria-hidden="true">{SUBJECT_META[e.skill.subject]?.emoji ?? '📚'}</span>
        <Link
          to={`/teacher?skill=${encodeURIComponent(e.skill.id)}`}
          className="min-w-0 flex-1 truncate font-semibold text-navy-900 hover:text-gold-700"
        >
          {e.skill.name}
        </Link>
        <span className={`pill shrink-0 ${LABEL_STYLES[e.label]}`}>{e.label}</span>
        <span className="pill shrink-0 bg-navy-50 text-navy-700 ring-navy-100">
          confidence {e.confidence}%
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-navy-50" aria-hidden="true">
        <div
          className="h-full rounded-full bg-gradient-to-r from-gold-400 to-emerald-500"
          style={{ width: `${e.confidence}%` }}
        />
      </div>
      <p className="mt-1.5 text-sm text-navy-500">
        {e.skill.subject} · {e.reason}
        {e.scores.length > 0 && <> · scores {e.scores.join(' → ')}</>}
      </p>
    </li>
  );
}

function AgentCard({ emoji, title, lines }: { emoji: string; title: string; lines: string[] }) {
  return (
    <div className="rounded-3xl bg-cream-50 px-5 py-4 ring-1 ring-navy-50">
      <h4 className="font-display text-lg font-semibold text-navy-900">
        {emoji} {title}
      </h4>
      <ul className="mt-2 space-y-1.5 text-[15px] leading-relaxed text-navy-700">
        {lines.map((line, i) => (
          <li key={i}>• {line}</li>
        ))}
      </ul>
    </div>
  );
}

export default function MasteryEngine({
  student,
  skills,
  refreshKey = 0,
}: {
  student: Student;
  skills: Skill[];
  refreshKey?: number;
}) {
  const [grades, setGrades] = useState<GradebookEntry[]>([]);
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [studentSkills, setStudentSkills] = useState<StudentSkill[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    async function load() {
      const [g, s, ss, att] = await Promise.all([
        safeRows<GradebookEntry>(
          supabase!.from('gradebook_entries').select('*').eq('student_id', student.id)
            .order('date', { ascending: false }).limit(500),
        ),
        safeRows<PracticeSession>(
          supabase!.from('practice_sessions').select('*').eq('student_id', student.id)
            .order('created_at', { ascending: false }).limit(500),
        ),
        safeRows<StudentSkill>(
          supabase!.from('student_skills').select('*').eq('student_id', student.id),
        ),
        safeRows<AttendanceRecord>(
          supabase!.from('attendance_records').select('*').eq('student_id', student.id)
            .order('date', { ascending: false }).limit(1000),
        ),
      ]);
      if (cancelled) return;
      setGrades(g);
      setSessions(s);
      setStudentSkills(ss);
      setAttendance(att);
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [student.id, refreshKey]);

  const derived = useMemo(() => {
    const evidence = buildSkillEvidence(skills, studentSkills, sessions, grades);
    const summary = summarizeMastery(evidence);
    const gaps = prerequisiteGaps(skills, studentSkills, evidence);
    const streak = learningStreak(attendance, sessions);
    const agents = buildAgentInsights(student.first_name, evidence, summary, gaps, grades, streak);
    return { evidence, summary, gaps, streak, agents };
  }, [skills, studentSkills, sessions, grades, attendance, student.first_name]);

  const { evidence, summary, streak, agents } = derived;
  const visible = showAll ? evidence : evidence.slice(0, 8);

  return (
    <section className="card animate-fade-up mt-8 p-6 sm:p-8" aria-label={`Mastery Engine for ${student.first_name}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="section-title">🧠 Mastery Engine</h2>
          <p className="mt-1 max-w-2xl text-sm text-navy-500">
            What {student.first_name} knows, what needs work, and what to teach next — judged from
            evidence (attempts, independent vs assisted work, recent scores, retention), not just a
            grade average. It recommends; you approve every advancement.
          </p>
        </div>
        <span className="pill shrink-0 bg-orange-50 text-orange-700 ring-orange-200" title="Consecutive school days with attendance or practice">
          🔥 {streak.current}-day learning streak
          {streak.longest > streak.current && ` · best ${streak.longest}`}
        </span>
      </div>

      {loading ? (
        <p className="mt-6 text-sm font-medium text-navy-500">Reading {student.first_name}'s evidence…</p>
      ) : evidence.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-cream-50 px-4 py-3.5 text-[15px] text-navy-700 ring-1 ring-navy-50">
          No learning evidence yet. Start an AI Teacher lesson — teach first, then practice — and the
          Mastery Engine will begin tracking what {student.first_name} knows.
        </p>
      ) : (
        <>
          {/* Knows / struggles / teach next ------------------------------- */}
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <div className="rounded-3xl bg-emerald-50 px-5 py-4 ring-1 ring-emerald-100">
              <h3 className="font-display text-lg font-semibold text-emerald-900">✅ What {student.first_name} knows</h3>
              {summary.knows.length === 0 ? (
                <p className="mt-2 text-[15px] text-navy-600">Nothing at mastery evidence yet — keep teaching.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-[15px] text-navy-700">
                  {summary.knows.map((e) => (
                    <li key={e.skill.id}>• {e.skill.name} <span className="text-navy-400">({e.label.toLowerCase()})</span></li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-3xl bg-amber-50 px-5 py-4 ring-1 ring-amber-100">
              <h3 className="font-display text-lg font-semibold text-amber-900">💪 Struggling with</h3>
              {summary.struggles.length === 0 ? (
                <p className="mt-2 text-[15px] text-navy-600">No recent scores under 70%. Holding strong!</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-[15px] text-navy-700">
                  {summary.struggles.map((e) => (
                    <li key={e.skill.id}>
                      •{' '}
                      <Link to={`/teacher?skill=${encodeURIComponent(e.skill.id)}`} className="font-semibold hover:text-gold-700">
                        {e.skill.name}
                      </Link>{' '}
                      — latest {e.latestScore}%
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-3xl bg-gold-50 px-5 py-4 ring-1 ring-gold-200">
              <h3 className="font-display text-lg font-semibold text-gold-900">🎯 Teach next</h3>
              {summary.teachNext.length === 0 ? (
                <p className="mt-2 text-[15px] text-navy-600">Pick the next lesson from Today's lessons in the AI Teacher.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-[15px] text-navy-700">
                  {summary.teachNext.map((e) => (
                    <li key={e.skill.id}>
                      •{' '}
                      <Link to={`/teacher?skill=${encodeURIComponent(e.skill.id)}`} className="font-semibold hover:text-gold-700">
                        {e.skill.name}
                      </Link>{' '}
                      <span className="text-navy-400">({e.confidence}% confidence)</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {summary.readyForReview.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3.5 text-sm font-medium text-amber-900 ring-1 ring-amber-200">
              <span className="flex-1">
                🌟 {summary.readyForReview.length} skill{summary.readyForReview.length === 1 ? '' : 's'} show
                mastery-level evidence and are ready for your review. Nothing advances until you approve.
              </span>
              <a href="#recommendations-queue" className="btn-navy btn-sm shrink-0">
                Review approvals <IconArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          {/* Recommended next activities ----------------------------------- */}
          <h3 className="mt-7 text-sm font-bold uppercase tracking-[0.14em] text-navy-400">
            Recommended next activities
          </h3>
          <ul className="mt-3 space-y-1.5 text-[15px] text-navy-700">
            {agents.weeklyPlan.map((line, i) => (
              <li key={i}>• {line}</li>
            ))}
          </ul>

          {/* Per-skill evidence -------------------------------------------- */}
          <h3 className="mt-7 text-sm font-bold uppercase tracking-[0.14em] text-navy-400">
            Skill evidence — attempts, independence & retention
          </h3>
          <ul className="mt-3 space-y-2">
            {visible.map((e) => (
              <EvidenceRow key={e.skill.id} e={e} />
            ))}
          </ul>
          {evidence.length > 8 && (
            <button type="button" onClick={() => setShowAll((v) => !v)} className="btn-ghost btn-sm mt-3">
              {showAll ? 'Show fewer skills' : `Show all ${evidence.length} skills with evidence`}
            </button>
          )}

          {/* Intelligence agents ------------------------------------------- */}
          <h3 className="mt-8 text-sm font-bold uppercase tracking-[0.14em] text-navy-400">
            🤖 Valorship Intelligence
          </h3>
          <p className="mt-1 text-sm text-navy-500">
            Learning Coach = 🙋 Ask the Teacher in lessons. These helpers read the same records:
          </p>
          <div className="mt-3 grid gap-4 lg:grid-cols-3">
            <AgentCard emoji="👩‍🏫" title="Parent Assistant" lines={agents.parentAssistant} />
            <AgentCard emoji="🗺️" title="Curriculum Planner" lines={agents.curriculumPlanner} />
            <AgentCard emoji="📝" title="Assessment Agent" lines={agents.assessmentAgent} />
          </div>
        </>
      )}
    </section>
  );
}
