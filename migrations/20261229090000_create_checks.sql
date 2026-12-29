-- Everything here is reached only by the app's own server code, which connects as the owner.
-- Row level security is on with no policies and nothing is granted, so the public Data API
-- can read and write none of it.

create table public.checks (
  id          bigint generated always as identity primary key,
  person_hash text not null unique,
  view_hash   text not null unique,
  agent_hash  text not null unique,
  started_by  text not null check (started_by in ('person', 'ai')),
  request     text not null,
  reply       text,
  reply_reads integer not null default 0,
  reports     integer not null default 0,
  created_at  timestamptz not null default now(),
  finished_at timestamptz,
  expires_at  timestamptz not null default now() + interval '30 days'
);
create index checks_expires_idx on public.checks (expires_at);

create table public.items (
  check_id     bigint not null references public.checks (id) on delete cascade,
  n            integer not null,
  text         text not null,
  how_to_check text not null,
  source       text check (source in ('reply', 'ai')),
  label        text not null default 'Not mentioned'
               check (label in ('Shown', 'Only claimed', 'Not finished', 'Not mentioned')),
  quote        text,
  note         text,
  checked_at   timestamptz,
  primary key (check_id, n)
);

-- `who` is 'total' or a one-way code for a visitor that changes every day.
create table public.usage (
  day  date not null,
  who  text not null,
  used integer not null,
  primary key (day, who)
);

create table public.day_salts (
  day  date primary key,
  salt text not null
);

alter table public.checks enable row level security;
alter table public.items enable row level security;
alter table public.usage enable row level security;
alter table public.day_salts enable row level security;
