-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.

create table if not exists public.guestbook_messages (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  message     text not null,
  approved    boolean not null default false,
  created_at  timestamptz not null default now(),

  -- the database enforces the same limits as the website
  constraint name_length    check (char_length(btrim(name)) between 1 and 11),
  constraint message_length check (char_length(btrim(message)) between 1 and 600),
  constraint message_words  check (cardinality(regexp_split_to_array(btrim(message), '\s+')) <= 45)
);

alter table public.guestbook_messages enable row level security;

-- Visitors may READ approved messages only.
drop policy if exists "public can read approved" on public.guestbook_messages;
create policy "public can read approved"
  on public.guestbook_messages for select
  to anon, authenticated
  using (approved = true);

-- Visitors may ADD messages, but only unapproved ones.
drop policy if exists "public can add pending" on public.guestbook_messages;
create policy "public can add pending"
  on public.guestbook_messages for insert
  to anon, authenticated
  with check (approved = false);

-- No update/delete policy exists, so visitors can never change or remove messages.
grant select, insert on public.guestbook_messages to anon, authenticated;

-- To approve a message: Table Editor -> guestbook_messages -> tick "approved" on the row.
