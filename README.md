# Valorship

**Valorship — AI-powered homeschool learning and mastery platform.**

Valorship is an Excel-based K-12 AI Homeschool Teacher & Parent Command Center. It helps a homeschool parent plan lessons, record what a student actually did, decide whether a skill is truly mastered, and choose the next skill to teach — without advancing a child just because a worksheet was finished with help.

## The core workflow

Lesson Planner → Assessment Results → Student Evidence → Mastery Eligibility → Student Learning Profile → Recommendation Engine → Next Skill

1. **Lesson Planner** — Plan/check the lesson for a specific skill. Each skill belongs to a subject and grade level and can have prerequisite skills that should come first.
2. **Assessment Results** — After teaching, record the assessment score for that skill.
3. **Student Evidence** — Record evidence of the student's work separately from the score, including whether the work was done **independently** or with **parent/AI assistance**, and whether the student completed a **transfer task** (using the skill in a new situation, not just repeating the same worksheet).
4. **Mastery Eligibility** — A skill is not mastered on score alone. Eligibility depends on the assessment result plus the evidence: independent work and transfer-task evidence matter. Assisted work does not count the same as independent work.
5. **Student Learning Profile** — Results and evidence pulled together so strengths, skill gaps, and patterns are visible in one place.
6. **Recommendation Engine** — Using the profile, mastery status, and prerequisite/Next Skill links, Valorship recommends what to teach next: move forward, practice more, or go back to a prerequisite gap.
7. **Next Skill** — The recommendation points to the next skill in the chain. **Parent approval is separate from automatic advancement** — the system can recommend, but the parent makes the final call.

## What Valorship tracks

- Student profiles
- Attendance
- Lesson and check planning
- Assessment results by skill
- Student evidence, including independent vs. parent/AI-assisted work
- Mastery status and eligibility
- Learning profile, strengths, and skill gaps
- Placement results
- Curriculum roadmap by grade and subject

## Subjects and structure

Math, Reading/Language Arts, Writing, Science, and Social Studies. Skills are organized with prerequisites and Next Skill links, expanding grade by grade toward K-12. The existing workbook structure is preserved — cleaned up and extended, not rebuilt from scratch.

## Design rules

- Do not advance a student on an assessment score alone; require evidence.
- Independent work and assisted work must stay distinguishable.
- A transfer task is required evidence of real mastery.
- Parent approval stays separate from any automatic recommendation.
- Legacy/old skill chains should be cleaned out so they do not drive recommendations.
- Student Evidence must feed the recommendation, not sit separate from it.

## Docs

- [How Valorship Operates](docs/how-valorship-operates.md)
- [Parent Tester Kit](docs/parent-tester-kit.md)

## Status

In active development. The workbook is being built and tested with a pilot student before parent testing opens.
