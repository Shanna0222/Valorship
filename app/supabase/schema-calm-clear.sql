-- Calm & Clear mode settings per student (optional; app works device-only
-- until this runs). Safe to re-run.
alter table public.students add column if not exists calm_clear jsonb;
