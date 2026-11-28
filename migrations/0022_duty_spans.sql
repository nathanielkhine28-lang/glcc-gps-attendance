create table if not exists duty_spans (
  id text primary key,
  session_id text not null,
  user_id text not null,
  display_name text not null,
  mark text not null check (mark in ('waiting', 'teaching')),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
