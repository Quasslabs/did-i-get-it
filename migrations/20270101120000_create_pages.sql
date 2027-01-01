-- One private page for one person, with one AI key. Checks started with that key belong to the
-- page. Only one-way codes of the page link and the key are kept.
-- This only adds things: every check made before it keeps working, with no page.

create table public.pages (
  id             bigint generated always as identity primary key,
  page_hash      text not null unique,
  ai_hash        text not null unique,
  created_at     timestamptz not null default now(),
  key_expires_at timestamptz not null default now() + interval '30 days'
);

-- share_hash is the one-way code of the link the person shares, for a check on a private page.
alter table public.checks
  add column page_id bigint references public.pages (id) on delete cascade,
  add column share_hash text unique;
create index checks_page_idx on public.checks (page_id);

alter table public.pages enable row level security;
