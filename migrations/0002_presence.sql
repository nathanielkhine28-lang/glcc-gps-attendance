create table if not exists profiles (
  user_id text primary key,
  role text not null check (role in ('student', 'mentor', 'admin')),
  display_name text not null,
  student_code text,
  created_at timestamptz not null default now()
);

create table if not exists class_sessions (
  id text primary key,
  mentor_user_id text not null,
  mentor_name text not null,
  course_code text not null,
  title text not null,
  room_label text not null,
  center_lat double precision not null,
  center_lng double precision not null,
  radius_m integer not null,
  status text not null default 'open' check (status in ('open', 'ended')),
  rehearsal boolean not null default false,
  join_code text not null unique,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists class_sessions_mentor_idx on class_sessions (mentor_user_id);
create index if not exists class_sessions_status_idx on class_sessions (status, started_at desc);

create table if not exists presence (
  session_id text not null references class_sessions (id),
  user_id text not null,
  role text not null,
  display_name text not null,
  student_code text,
  status text not null check (status in ('present', 'weak', 'absent')),
  distance_m double precision,
  accuracy_m double precision,
  lat double precision,
  lng double precision,
  nudged boolean not null default false,
  weak_since timestamptz,
  joined_at timestamptz not null default now(),
  last_ping_at timestamptz not null default now(),
  primary key (session_id, user_id)
);

create index if not exists presence_user_idx on presence (user_id);
