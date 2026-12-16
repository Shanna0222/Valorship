import { supabase } from './supabaseClient';

/* ---------------------------------------------------------------------------
   Admin "Tester Statistics" data layer.

   Reads usage statistics across all families. This only works for users
   listed in public.app_admins (see supabase/schema-admin.sql); for anyone
   else RLS returns just their own family's rows, and the page refuses to
   render before fetching anyway.

   Privacy minimization: queries deliberately select only usage fields —
   counts, subjects, scores, dates, first names, grade levels. Never
   student last names, birth dates, notes, or teacher-question text.
   Headline totals/funnel/activity/subject numbers cover tester families
   only; the owner's own accounts appear in the family list marked
   "Owner" but are excluded from those aggregates.
--------------------------------------------------------------------------- */

export const OWNER_EMAILS = ['shannavaughn0@gmail.com', 'shannabrousseau@gmail.com'];

const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE_SIZE = 1000;

/** True only when the signed-in user has a row in app_admins. Never throws. */
export async function isCurrentUserAdmin(): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user.id;
    if (!userId) return false;
    const { data, error } = await supabase
      .from('app_admins')
      .select('user_id')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Row shapes (only the columns we select)                             */
/* ------------------------------------------------------------------ */

interface ProfileRow {
  id: string;
  email: string;
  display_name: string | null;
  created_at: string;
}

interface StudentRow {
  id: string;
  parent_id: string;
  first_name: string;
  grade_level: string | null;
  coins: number | null;
  created_at: string;
}

interface PracticeRow {
  parent_id: string;
  student_id: string;
  skill_id: string;
  subject: string;
  total: number;
  correct: number;
  score_pct: number;
  created_at: string;
}

interface GradebookRow {
  parent_id: string;
  student_id: string;
  subject: string;
  score: number;
  points_possible: number;
  date: string;
  created_at: string;
}

interface AttendanceRow {
  parent_id: string;
  student_id: string;
  date: string;
  status: string;
  created_at: string;
}

interface StudentSkillRow {
  parent_id: string;
  student_id: string;
  level: string;
  parent_approved: boolean;
  updated_at: string;
}

interface TeacherQuestionRow {
  parent_id: string;
  student_id: string;
  subject: string | null;
  kind: string;
  created_at: string;
}

interface RecommendationRow {
  parent_id: string;
  student_id: string;
  status: string;
  created_at: string;
}

/* ------------------------------------------------------------------ */
/* Result shapes                                                       */
/* ------------------------------------------------------------------ */

export type FamilyStatus = 'owner' | 'not-started' | 'set-up' | 'active' | 'quiet';

export const FAMILY_STATUS_LABELS: Record<FamilyStatus, string> = {
  owner: 'Owner',
  'not-started': 'Not started — no student yet',
  'set-up': 'Set up — no practice yet',
  active: 'Active this week',
  quiet: 'Quiet — needs a nudge',
};

export interface TesterFamilyStudent {
  id: string;
  firstName: string;
  gradeLevel: string | null;
}

export interface TesterFamily {
  parentId: string;
  email: string;
  displayName: string | null;
  isOwner: boolean;
  joinedAt: string;
  students: TesterFamilyStudent[];
  practiceSessions: number;
  questionsAnswered: number;
  questionsCorrect: number;
  avgPracticeScore: number | null;
  masteredSkills: number;
  teacherQuestions: number;
  gradebookEntries: number;
  attendanceDays: number;
  pendingRecommendations: number;
  coins: number;
  lastActiveAt: string | null;
  status: FamilyStatus;
  statusLabel: string;
}

export interface FunnelStep {
  key: string;
  label: string;
  count: number;
  /** Percent of tester families, 0–100. */
  pct: number;
}

export interface SubjectStat {
  subject: string;
  sessions: number;
  questionsAnswered: number;
  questionsCorrect: number;
  avgScore: number | null;
}

export interface TesterStats {
  generatedAt: string;
  /** Tester families only (owner accounts excluded). */
  totals: {
    families: number;
    students: number;
    practiceSessions: number;
    questionsAnswered: number;
    questionsCorrect: number;
    avgPracticeScore: number | null;
    masteredSkills: number;
    teacherQuestions: number;
    attendanceDays: number;
    gradebookEntries: number;
    pendingRecommendations: number;
  };
  funnel: FunnelStep[];
  activity: {
    activeLast7Days: number;
    activeLast30Days: number;
    quiet7PlusDays: number;
    notStarted: number;
    setUpNoPractice: number;
  };
  subjects: SubjectStat[];
  /** All families including owner accounts, most recently active first. */
  families: TesterFamily[];
}

/* ------------------------------------------------------------------ */
/* Fetching                                                            */
/* ------------------------------------------------------------------ */

interface FetchSpec {
  table: string;
  columns: string;
  orderBy: string;
  ascending: boolean;
  maxRows: number;
  /** Missing optional tables (schema not run) read as empty. */
  optional?: boolean;
}

async function fetchRows<T>(spec: FetchSpec): Promise<T[]> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const rows: T[] = [];
  while (rows.length < spec.maxRows) {
    const from = rows.length;
    const to = Math.min(from + PAGE_SIZE, spec.maxRows) - 1;
    const { data, error } = await supabase
      .from(spec.table)
      .select(spec.columns)
      .order(spec.orderBy, { ascending: spec.ascending })
      .range(from, to);
    if (error) {
      if (spec.optional) return [];
      throw new Error(`Could not load ${spec.table}: ${error.message}`);
    }
    const page = (data ?? []) as unknown as T[];
    rows.push(...page);
    if (page.length < to - from + 1) break;
  }
  return rows;
}

/* ------------------------------------------------------------------ */
/* Aggregation                                                         */
/* ------------------------------------------------------------------ */

function timeOf(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? null : t;
}

function maxTime(current: number | null, candidate: string | null | undefined): number | null {
  const t = timeOf(candidate);
  if (t === null) return current;
  return current === null ? t : Math.max(current, t);
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

export async function fetchTesterStats(): Promise<TesterStats> {
  const [profiles, students, practice, gradebook, attendance, studentSkills, questions, recommendations] =
    await Promise.all([
      fetchRows<ProfileRow>({
        table: 'profiles',
        columns: 'id,email,display_name,created_at',
        orderBy: 'created_at',
        ascending: false,
        maxRows: 1000,
      }),
      fetchRows<StudentRow>({
        table: 'students',
        columns: 'id,parent_id,first_name,grade_level,coins,created_at',
        orderBy: 'created_at',
        ascending: true,
        maxRows: 2000,
      }),
      fetchRows<PracticeRow>({
        table: 'practice_sessions',
        columns: 'parent_id,student_id,skill_id,subject,total,correct,score_pct,created_at',
        orderBy: 'created_at',
        ascending: false,
        maxRows: 10000,
      }),
      fetchRows<GradebookRow>({
        table: 'gradebook_entries',
        columns: 'parent_id,student_id,subject,score,points_possible,date,created_at',
        orderBy: 'created_at',
        ascending: false,
        maxRows: 10000,
      }),
      fetchRows<AttendanceRow>({
        table: 'attendance_records',
        columns: 'parent_id,student_id,date,status,created_at',
        orderBy: 'created_at',
        ascending: false,
        maxRows: 10000,
      }),
      fetchRows<StudentSkillRow>({
        table: 'student_skills',
        columns: 'parent_id,student_id,level,parent_approved,updated_at',
        orderBy: 'updated_at',
        ascending: false,
        maxRows: 20000,
      }),
      fetchRows<TeacherQuestionRow>({
        table: 'teacher_questions',
        columns: 'parent_id,student_id,subject,kind,created_at',
        orderBy: 'created_at',
        ascending: false,
        maxRows: 10000,
        optional: true,
      }),
      fetchRows<RecommendationRow>({
        table: 'recommendations',
        columns: 'parent_id,student_id,status,created_at',
        orderBy: 'created_at',
        ascending: false,
        maxRows: 5000,
        optional: true,
      }),
    ]);

  const now = Date.now();
  const ownerEmails = new Set(OWNER_EMAILS.map((e) => e.toLowerCase()));
  const isOwnerProfile = (p: ProfileRow) => ownerEmails.has(p.email.toLowerCase());
  const ownerIds = new Set(profiles.filter(isOwnerProfile).map((p) => p.id));
  const isTesterRow = (parentId: string) => !ownerIds.has(parentId);

  const groupByParent = <T extends { parent_id: string }>(rows: T[]) => {
    const map = new Map<string, T[]>();
    rows.forEach((row) => {
      const list = map.get(row.parent_id) ?? [];
      list.push(row);
      map.set(row.parent_id, list);
    });
    return map;
  };

  const studentsByParent = groupByParent(students);
  const practiceByParent = groupByParent(practice);
  const gradebookByParent = groupByParent(gradebook);
  const attendanceByParent = groupByParent(attendance);
  const skillsByParent = groupByParent(studentSkills);
  const questionsByParent = groupByParent(questions);
  const recommendationsByParent = groupByParent(recommendations);

  const attendanceDaysOf = (rows: AttendanceRow[]) =>
    new Set(
      rows
        .filter((r) => r.status !== 'Absent')
        .map((r) => `${r.student_id}|${r.date}`),
    ).size;

  const masteredOf = (rows: StudentSkillRow[]) =>
    rows.filter((r) => r.level === 'Mastered' && r.parent_approved).length;

  const families: TesterFamily[] = profiles.map((profile) => {
    const familyStudents = studentsByParent.get(profile.id) ?? [];
    const familyPractice = practiceByParent.get(profile.id) ?? [];
    const familyGradebook = gradebookByParent.get(profile.id) ?? [];
    const familyAttendance = attendanceByParent.get(profile.id) ?? [];
    const familySkills = skillsByParent.get(profile.id) ?? [];
    const familyQuestions = questionsByParent.get(profile.id) ?? [];
    const familyRecommendations = recommendationsByParent.get(profile.id) ?? [];

    let lastActive: number | null = null;
    familyPractice.forEach((r) => { lastActive = maxTime(lastActive, r.created_at); });
    familyGradebook.forEach((r) => { lastActive = maxTime(lastActive, r.created_at); });
    familyAttendance.forEach((r) => { lastActive = maxTime(lastActive, r.created_at); });
    familyQuestions.forEach((r) => { lastActive = maxTime(lastActive, r.created_at); });

    const isOwner = isOwnerProfile(profile);
    let status: FamilyStatus;
    if (isOwner) status = 'owner';
    else if (familyStudents.length === 0) status = 'not-started';
    else if (familyPractice.length === 0) status = 'set-up';
    else if (lastActive !== null && now - lastActive <= 7 * DAY_MS) status = 'active';
    else status = 'quiet';

    return {
      parentId: profile.id,
      email: profile.email,
      displayName: profile.display_name,
      isOwner,
      joinedAt: profile.created_at,
      students: familyStudents.map((s) => ({
        id: s.id,
        firstName: s.first_name,
        gradeLevel: s.grade_level,
      })),
      practiceSessions: familyPractice.length,
      questionsAnswered: familyPractice.reduce((sum, r) => sum + (r.total ?? 0), 0),
      questionsCorrect: familyPractice.reduce((sum, r) => sum + (r.correct ?? 0), 0),
      avgPracticeScore: average(familyPractice.map((r) => Number(r.score_pct))),
      masteredSkills: masteredOf(familySkills),
      teacherQuestions: familyQuestions.length,
      gradebookEntries: familyGradebook.length,
      attendanceDays: attendanceDaysOf(familyAttendance),
      pendingRecommendations: familyRecommendations.filter((r) => r.status === 'pending').length,
      coins: familyStudents.reduce((sum, s) => sum + (s.coins ?? 0), 0),
      lastActiveAt: lastActive === null ? null : new Date(lastActive).toISOString(),
      status,
      statusLabel: FAMILY_STATUS_LABELS[status],
    };
  });

  families.sort((a, b) => {
    const at = timeOf(a.lastActiveAt);
    const bt = timeOf(b.lastActiveAt);
    if (at === null && bt === null) return (timeOf(b.joinedAt) ?? 0) - (timeOf(a.joinedAt) ?? 0);
    if (at === null) return 1;
    if (bt === null) return -1;
    return bt - at;
  });

  const testerFamilies = families.filter((f) => !f.isOwner);
  const testerPractice = practice.filter((r) => isTesterRow(r.parent_id));
  const testerAttendance = attendance.filter((r) => isTesterRow(r.parent_id));

  const activeWithin = (days: number) =>
    testerFamilies.filter((f) => {
      const t = timeOf(f.lastActiveAt);
      return t !== null && now - t <= days * DAY_MS;
    }).length;

  const funnelCounts: { key: string; label: string; count: number }[] = [
    { key: 'signed-up', label: 'Signed up', count: testerFamilies.length },
    {
      key: 'added-student',
      label: 'Added a student',
      count: testerFamilies.filter((f) => f.students.length > 0).length,
    },
    {
      key: 'first-practice',
      label: 'Completed first practice',
      count: testerFamilies.filter((f) => f.practiceSessions > 0).length,
    },
    { key: 'active-7', label: 'Active in last 7 days', count: activeWithin(7) },
    {
      key: 'mastered',
      label: 'Has a parent-approved mastered skill',
      count: testerFamilies.filter((f) => f.masteredSkills > 0).length,
    },
  ];

  const subjectMap = new Map<string, PracticeRow[]>();
  testerPractice.forEach((row) => {
    const list = subjectMap.get(row.subject) ?? [];
    list.push(row);
    subjectMap.set(row.subject, list);
  });
  const subjects: SubjectStat[] = [...subjectMap.entries()]
    .map(([subject, rows]) => ({
      subject,
      sessions: rows.length,
      questionsAnswered: rows.reduce((sum, r) => sum + (r.total ?? 0), 0),
      questionsCorrect: rows.reduce((sum, r) => sum + (r.correct ?? 0), 0),
      avgScore: average(rows.map((r) => Number(r.score_pct))),
    }))
    .sort((a, b) => b.sessions - a.sessions);

  return {
    generatedAt: new Date(now).toISOString(),
    totals: {
      families: testerFamilies.length,
      students: testerFamilies.reduce((sum, f) => sum + f.students.length, 0),
      practiceSessions: testerPractice.length,
      questionsAnswered: testerPractice.reduce((sum, r) => sum + (r.total ?? 0), 0),
      questionsCorrect: testerPractice.reduce((sum, r) => sum + (r.correct ?? 0), 0),
      avgPracticeScore: average(testerPractice.map((r) => Number(r.score_pct))),
      masteredSkills: testerFamilies.reduce((sum, f) => sum + f.masteredSkills, 0),
      teacherQuestions: testerFamilies.reduce((sum, f) => sum + f.teacherQuestions, 0),
      attendanceDays: attendanceDaysOf(testerAttendance),
      gradebookEntries: testerFamilies.reduce((sum, f) => sum + f.gradebookEntries, 0),
      pendingRecommendations: testerFamilies.reduce(
        (sum, f) => sum + f.pendingRecommendations,
        0,
      ),
    },
    funnel: funnelCounts.map((step) => ({
      ...step,
      pct:
        testerFamilies.length === 0
          ? 0
          : Math.round((step.count / testerFamilies.length) * 100),
    })),
    activity: {
      activeLast7Days: activeWithin(7),
      activeLast30Days: activeWithin(30),
      quiet7PlusDays: testerFamilies.filter((f) => {
        const last = timeOf(f.lastActiveAt);
        if (last !== null) return now - last > 7 * DAY_MS;
        const joined = timeOf(f.joinedAt);
        return joined !== null && now - joined > 7 * DAY_MS;
      }).length,
      notStarted: testerFamilies.filter((f) => f.status === 'not-started').length,
      setUpNoPractice: testerFamilies.filter((f) => f.status === 'set-up').length,
    },
    subjects,
    families,
  };
}
