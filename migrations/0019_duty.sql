alter table profiles drop constraint if exists profiles_role_check;
alter table profiles add constraint profiles_role_check
  check (role in ('student', 'mentor', 'admin', 'team-leader', 'head'));

alter table class_sessions add column if not exists kind text not null default 'teach';
alter table presence add column if not exists duty text;
