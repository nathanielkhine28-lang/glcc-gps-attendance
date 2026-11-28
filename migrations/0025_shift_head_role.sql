alter table presence drop constraint if exists presence_role_check;
alter table presence add constraint presence_role_check
  check (role in ('student', 'mentor', 'admin', 'team-leader', 'head'));
