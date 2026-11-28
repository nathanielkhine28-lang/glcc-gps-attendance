delete from presence p
using class_sessions s
where p.session_id = s.id
  and s.kind = 'duty'
  and p.role = 'student';
