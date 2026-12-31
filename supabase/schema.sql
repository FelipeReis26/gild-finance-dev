-- Gild: encrypted sync. Paste into Supabase → SQL Editor → Run, once.
-- The server only ever stores encrypted data: each device encrypts before
-- sending, with a key made from the person's password. Row Level Security
-- means every signed-in person can reach their own rows and nobody else's.

-- One row per person: the salt and their data key, wrapped with their vault
-- passphrase (wrap 'passphrase', since 2.14.0), plus a second wrap with their
-- recovery key. Projects made before 2.14.0 add the last four columns with
-- vault-passphrase.sql.
create table if not exists public.gild_vaults (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  salt text not null,
  iterations integer not null,
  key_iv text not null,
  key_data text not null,
  wrap text not null default 'password' check (wrap in ('password', 'passphrase')),
  rec_salt text,
  rec_iv text,
  rec_data text,
  updated_at timestamptz not null default now()
);

-- The synced data: one row per transaction, one per other setting/list.
create sequence if not exists public.gild_records_seq;
create table if not exists public.gild_records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  k text not null,
  id text not null,
  iv text,
  data text,
  deleted boolean not null default false,
  client_ts bigint not null,
  seq bigint not null default nextval('public.gild_records_seq'),
  updated_at timestamptz not null default now(),
  primary key (user_id, k, id)
);
create index if not exists gild_records_user_seq on public.gild_records (user_id, seq);

-- Every write gets a new seq, so devices can ask for "everything since N".
create or replace function public.gild_touch() returns trigger language plpgsql as $$
begin
  new.seq := nextval('public.gild_records_seq');
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists gild_records_touch on public.gild_records;
create trigger gild_records_touch before insert or update on public.gild_records
  for each row execute function public.gild_touch();

alter table public.gild_vaults enable row level security;
alter table public.gild_records enable row level security;

drop policy if exists "own vault" on public.gild_vaults;
create policy "own vault" on public.gild_vaults for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "own records" on public.gild_records;
create policy "own records" on public.gild_records for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Upload: the newer edit wins. A row only replaces the stored one when its
-- client_ts is at least as new, so a slow device can't undo a later change.
create or replace function public.gild_push(rows jsonb) returns void
language sql security invoker set search_path = public as $$
  insert into public.gild_records (user_id, k, id, iv, data, deleted, client_ts)
  select auth.uid(), r->>'k', r->>'id', r->>'iv', r->>'data', coalesce((r->>'deleted')::boolean, false), (r->>'client_ts')::bigint
  from jsonb_array_elements(rows) as r
  on conflict (user_id, k, id) do update
    set iv = excluded.iv, data = excluded.data, deleted = excluded.deleted, client_ts = excluded.client_ts
    where public.gild_records.client_ts <= excluded.client_ts;
$$;

revoke all on function public.gild_push(jsonb) from public, anon;
grant execute on function public.gild_push(jsonb) to authenticated;
grant select, insert, update, delete on public.gild_vaults, public.gild_records to authenticated;
grant usage on sequence public.gild_records_seq to authenticated;
