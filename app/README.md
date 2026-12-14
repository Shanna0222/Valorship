# Valorship — Learning With Purpose

Valorship is a web-based homeschool learning platform for parents who need one
complete system for attendance tracking, grade tracking, skill mastery tracking,
curriculum management, and progress reporting — with **parents always in control**.

Valorship never automatically advances a student based only on grades. Parents
approve skill mastery, grade advancement, subject advancement, and course
completion. The system assists parents; it does not replace parental judgment.

Design: deep navy blue, gold, and white — clean, professional, educational,
trustworthy, and family-focused. Works on computers, Chromebooks, tablets, and
phones.

## Phase 1 (this scaffold)

Completely functional once connected to Supabase:

1. **Parent Login** — email/password accounts via Supabase Auth
2. **Student Profiles** — create, edit, and delete a profile per child
3. **Attendance Tracking** — Present / Absent / Excused / Educational Activity, with summaries
4. **Gradebook** — assignments, subjects, scores, percentages, letter grades,
   subject and overall averages
5. **Skill Mastery Tracking** — Not Introduced → Learning → Practicing →
   Near Mastery → Mastered, parent-adjusted, with history and explicit
   parent approval for mastery
6. **Dashboard** — students, attendance days, grade entries, and mastered skills at a glance
7. **Progress Reports** — weekly / monthly / nine-week / semester / school-year
   views of attendance rate, subject averages, and mastery counts, print-friendly

Subjects: Math, Reading / Language Arts, Science, Social Studies. The skill
catalog is seeded with each subject's skill areas, linked as learning paths
(prerequisite → skill → next skill).

## Tech stack

- **Frontend:** React + TypeScript + Tailwind CSS (Vite)
- **Backend:** Supabase (PostgreSQL + Auth, Row Level Security)
- **Hosting:** Vercel
- **Version control:** GitHub

## Local setup

You need [Node.js](https://nodejs.org) 18+ and a free [Supabase](https://supabase.com) account.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a Supabase project at [supabase.com/dashboard](https://supabase.com/dashboard)
   (New project → pick a name and a strong database password → Create).

3. In your Supabase project, open **SQL Editor → New query**, paste the entire
   contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
   This creates all tables, Row Level Security policies (parents only ever see
   their own rows), and seeds the skill catalog.

4. Copy the environment template and fill in your project values
   (Supabase dashboard → **Project Settings → API**):

   ```bash
   cp .env.example .env.local
   ```

   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```

   `.env.local` is git-ignored — never commit real keys.

5. Start the dev server:

   ```bash
   npm run dev
   ```

   Open the URL Vite prints (usually http://localhost:5173), create a parent
   account, and add your first student.

Until Supabase is connected, the app runs but shows a friendly setup notice
instead of data.

## Deploying to Vercel

1. Push this folder to a GitHub repository.
2. At [vercel.com](https://vercel.com), choose **Add New → Project** and import
   the repository. Vercel auto-detects Vite (build command `npm run build`,
   output directory `dist`).
3. In the Vercel project, go to **Settings → Environment Variables** and add:
   - `VITE_SUPABASE_URL` — your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` — your Supabase anon/public key
4. Deploy. Every push to the main branch redeploys automatically.
5. In Supabase, go to **Authentication → URL Configuration** and set the
   **Site URL** to your Vercel domain so confirmation emails link back correctly.

## Project structure

```
valorship-app/
├── index.html                  # Page shell, title "Valorship — Learning With Purpose"
├── package.json
├── vite.config.ts
├── tailwind.config.js          # Navy + gold palette
├── .env.example                # Supabase env placeholders (copy to .env.local)
├── supabase/
│   └── schema.sql              # Tables, RLS policies, skill catalog seed
├── docs/
│   └── platform-spec.md        # Full product specification
└── src/
    ├── main.tsx                # App entry (router + auth provider)
    ├── App.tsx                 # Routes + auth guard
    ├── index.css               # Tailwind + print styles
    ├── lib/
    │   ├── supabaseClient.ts   # Supabase client from env vars
    │   ├── types.ts            # Shared types, subjects, mastery levels
    │   └── useStudents.ts      # Student list hook
    ├── context/
    │   └── AuthContext.tsx     # Supabase Auth session, sign in/up/out
    ├── components/
    │   ├── Layout.tsx          # Navy sidebar, gold accents
    │   └── SetupNotice.tsx     # Shown until Supabase is connected
    └── pages/
        ├── Login.tsx           # Parent sign in / create account
        ├── Dashboard.tsx       # Stats cards + student list
        ├── Students.tsx        # Student profile CRUD
        ├── Attendance.tsx      # Log + list attendance
        ├── Gradebook.tsx       # Entries, averages, letter grades
        ├── Skills.tsx          # Mastery levels, parent approval
        └── Reports.tsx         # Progress report summaries, print-friendly
```

## Data model

- `profiles` — one row per parent account (created automatically on signup)
- `students` — child profiles owned by a parent
- `attendance_records` — date, status, optional educational activity
- `gradebook_entries` — assignment, subject, date, score / points possible
- `skills` — shared catalog with prerequisite / next-skill learning paths
- `student_skills` — current mastery level per student + skill, parent-approved flag
- `skill_history` — every level change, kept for progress history

Row Level Security is enabled on every table: a parent can only read and write
rows where `parent_id = auth.uid()`. The skills catalog is readable by any
signed-in user.

## Roadmap (Phase 2)

- **Student accounts** — students view assignments, assessments, progress, and
  achievements; they cannot change grades or attendance
- **AI Tutor** — explains concepts, generates practice questions and worksheets,
  step-by-step help adapted to the student's level. AI never changes grades and
  never overrides parent decisions
- **Worksheet Generator** — daily worksheets, weekly assessments, placement
  tests, remediation activities, parent customization
- **PDF reports** — daily / weekly / monthly / nine-week / semester /
  end-of-year report cards and transcripts with PDF export
- **Visual learning paths** — graphical prerequisite → next-skill progression
- **Assignment uploads** and achievement tracking

Long-term goal: a complete homeschooling operating system that helps parents
manage every aspect of their child's education while preserving parent
authority and oversight.
