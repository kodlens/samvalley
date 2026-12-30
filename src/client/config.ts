/**
 * Where accounts and cloud saves live. Both values are public by design: the rules in supabase/migrations decide who may see what.
 * Never put the secret key or the database password in this project.
 */
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? 'https://bwscarlagxknhzbeosyh.supabase.co';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_NCSm7xk4KR2VA4DWquCAGQ_7_Tmx33i';
