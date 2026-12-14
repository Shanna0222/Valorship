import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  url && anonKey && !url.includes('your-project-ref') && anonKey !== 'your-anon-public-key',
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!)
  : null;

export const SUPABASE_SETUP_MESSAGE =
  'Valorship is not connected to Supabase yet. Copy .env.example to .env.local, ' +
  'add your Supabase project URL and anon key, run supabase/schema.sql in the ' +
  'Supabase SQL editor, then restart the dev server. See README.md for steps.';
