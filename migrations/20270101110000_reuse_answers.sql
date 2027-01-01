-- The same text gets the same answer. An answer is looked up by a one-way code of the text, the
-- model and the version of the prompts and rules. It is always part of an open check, so deleting
-- a check, or its 30 days ending, takes the code and the answer with it.
-- This only adds things. Checks from before it have no code, so they are never looked up.

-- list_ms is how long the model took to write the list.
alter table public.checks add column list_code text, add column list_ms integer;
create index checks_list_code_idx on public.checks (list_code);

-- What the model said about one reply, before any rule picked a mark. JSON, kept as text
-- because jsonb refuses some characters that a model can write.
create table public.readings (
  check_id bigint not null references public.checks (id) on delete cascade,
  code     text not null,
  findings text not null,
  took_ms  integer not null,
  primary key (check_id, code)
);
create index readings_code_idx on public.readings (code);

alter table public.readings enable row level security;
