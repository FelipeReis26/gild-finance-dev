-- Gild: two step sign in, enforced by the database too. Paste into
-- Supabase → SQL Editor → Run, once (after schema.sql). Safe to run again.
--
-- Without this the app asks for the authenticator code, but the database
-- would still answer a session that only gave the password. With it, once
-- someone has turned on two step sign in, their vault and records are only
-- reachable from a session that also gave the code (aal2). People who haven't
-- turned it on carry on as before. These are restrictive policies, so they
-- apply on top of "own vault" and "own records" in schema.sql.

drop policy if exists "two step when on" on public.gild_vaults;
create policy "two step when on" on public.gild_vaults as restrictive for all to authenticated
  using (
    array[(select auth.jwt() ->> 'aal')] <@ (
      select case when count(id) > 0 then array['aal2'] else array['aal1', 'aal2'] end
      from auth.mfa_factors
      where user_id = (select auth.uid()) and status = 'verified'
    )
  );

drop policy if exists "two step when on" on public.gild_records;
create policy "two step when on" on public.gild_records as restrictive for all to authenticated
  using (
    array[(select auth.jwt() ->> 'aal')] <@ (
      select case when count(id) > 0 then array['aal2'] else array['aal1', 'aal2'] end
      from auth.mfa_factors
      where user_id = (select auth.uid()) and status = 'verified'
    )
  );
