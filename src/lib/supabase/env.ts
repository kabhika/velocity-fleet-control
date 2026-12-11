export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
/** Without Supabase settings the app runs in demo mode from src/data/fleet.json. */
export const LIVE = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
