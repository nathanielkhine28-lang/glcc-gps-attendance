delete from duty_spans
where session_id in (select id from class_sessions where id not like 'sample-%');

delete from presence
where session_id in (select id from class_sessions where id not like 'sample-%');

delete from class_sessions
where id not like 'sample-%';
