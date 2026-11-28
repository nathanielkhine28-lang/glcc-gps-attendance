create table if not exists head_shifts (
  id text primary key,
  user_id text not null,
  display_name text not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
