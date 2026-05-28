import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // Surface a clear failure during dev / on Vercel preview if env wasn't wired.
  // eslint-disable-next-line no-console
  console.error(
    "Supabase env vars missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local (and in Vercel project settings for deploys).",
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
