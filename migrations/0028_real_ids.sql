-- Replace account keys with the ID typed when the class or shift was created.
update presence p
set student_code = s.mentor_code
from class_sessions s
where p.session_id = s.id
  and p.user_id = s.mentor_user_id
  and s.mentor_code ~ '^[A-Za-z0-9-]{4,20}$'
  and (p.student_code is null or p.student_code !~ '^[A-Za-z0-9-]{4,20}$');

update presence p
set student_code = good.student_code
from (
  select distinct on (user_id) user_id, student_code
  from presence
  where student_code ~ '^[A-Za-z0-9-]{4,20}$'
  order by user_id, checked_in_at desc nulls last
) good
where p.user_id = good.user_id
  and (p.student_code is null or p.student_code !~ '^[A-Za-z0-9-]{4,20}$');

update profiles p
set student_code = good.student_code
from (
  select distinct on (user_id) user_id, student_code
  from presence
  where student_code ~ '^[A-Za-z0-9-]{4,20}$'
  order by user_id
) good
where p.user_id = good.user_id
  and (p.student_code is null or p.student_code !~ '^[A-Za-z0-9-]{4,20}$');
