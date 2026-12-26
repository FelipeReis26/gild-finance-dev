// Which Supabase project Gild syncs with. Both values are public by design:
// the publishable key only lets a signed-in person reach their own rows (Row
// Level Security, see supabase/schema.sql), and every row is encrypted on the
// device before it leaves. Never put the secret (service role) key here.
// A build can override them with VITE_SUPABASE_URL / VITE_SUPABASE_KEY.
// They live here, not in an env file, so every build (Vercel, the phone's
// scheduled reinstall from a clean checkout) gets them.
const env = import.meta.env || {}
export const SUPABASE_URL = env.VITE_SUPABASE_URL || 'https://kakksdapmlcrcingksyf.supabase.co'
export const SUPABASE_KEY = env.VITE_SUPABASE_KEY || 'sb_publishable_CpSV6k5D9uR_IazRw_98Cg_9U6A6liD'
// VITE_GILD_CLOUD=off runs a local build with no sync, for testing with made-up data.
export const cloudConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY) && env.VITE_GILD_CLOUD !== 'off'
