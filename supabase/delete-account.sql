-- Gild: delete my account. Paste into Supabase → SQL Editor → Run, once
-- (after schema.sql and two-step.sql). Safe to run again.
--
-- The app can't delete an account by itself, because that needs the secret
-- key, which never goes in the app. This function lets a signed-in person
-- delete their own account and nothing else. gild_vaults and gild_records
-- are set to "on delete cascade", so the encrypted copy goes with it, and
-- Supabase removes the sessions and two step codes along with the account.
--
-- Two checks make sure it's really the person and not a phone left open:
--   1. They gave their password in the last 10 minutes. The app asks for it
--      again on the confirm screen and signs in fresh before calling this.
--   2. If two step sign in is on, that fresh session also gave the code.

create or replace function public.gild_delete_account() returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  fresh boolean;
  needs_code boolean;
begin
  if uid is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  select exists (
    select 1
    from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as m
    where m ->> 'method' = 'password'
      and (m ->> 'timestamp')::bigint > extract(epoch from now())::bigint - 600
  ) into fresh;
  if not fresh then
    raise exception 'password_needed' using errcode = '28000';
  end if;

  select exists (
    select 1 from auth.mfa_factors where user_id = uid and status = 'verified'
  ) into needs_code;
  if needs_code and coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'code_needed' using errcode = '28000';
  end if;

  delete from auth.users where id = uid;
end $$;

revoke all on function public.gild_delete_account() from public, anon;
grant execute on function public.gild_delete_account() to authenticated;
