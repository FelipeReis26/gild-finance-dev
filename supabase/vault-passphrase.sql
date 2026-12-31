-- Gild 2.14.0: the vault passphrase. Paste into Supabase → SQL Editor → Run,
-- once, before 2.14.0 is installed anywhere. Safe to run again.
--
-- It only adds columns and a copy of the vault rows. Nothing that's there
-- changes, so 2.13.1 carries on working with it.
--   wrap      what the data key is wrapped with: 'password' until a signed-in
--             device moves it to 'passphrase'
--   rec_*     a second wrap of the same data key, with the recovery key

alter table public.gild_vaults
  add column if not exists wrap text not null default 'password',
  add column if not exists rec_salt text,
  add column if not exists rec_iv text,
  add column if not exists rec_data text;

alter table public.gild_vaults drop constraint if exists gild_vaults_wrap_check;
alter table public.gild_vaults add constraint gild_vaults_wrap_check check (wrap in ('password', 'passphrase'));

-- The way back: a copy of every vault row as it was before the move. Nobody
-- but the dashboard can read it, because it has no policies and no grants.
create table if not exists public.gild_vaults_before_2_10 as select * from public.gild_vaults;
alter table public.gild_vaults_before_2_10 enable row level security;
revoke all on public.gild_vaults_before_2_10 from anon, authenticated;

-- To check after the move (should say passphrase):
--   select wrap, rec_data is not null as has_recovery_key from public.gild_vaults;
--
-- Only if something went wrong: put the copy back, and the password opens it
-- exactly as before 2.14.0.
--   update public.gild_vaults v
--     set salt = b.salt, iterations = b.iterations, key_iv = b.key_iv, key_data = b.key_data,
--         wrap = 'password', rec_salt = null, rec_iv = null, rec_data = null
--   from public.gild_vaults_before_2_10 b where v.user_id = b.user_id;
--
-- A week after the move, with everything checked:
--   drop table public.gild_vaults_before_2_10;
