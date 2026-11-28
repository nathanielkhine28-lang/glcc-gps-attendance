insert into class_sessions (
  id, mentor_user_id, mentor_name, mentor_code, course_code, title, room_label,
  center_lat, center_lng, radius_m, status, rehearsal, join_code,
  started_at, ended_at, planned_in, planned_out, week_no
) values
  ('sample-irs-w12', 'sample-mentor', 'Pimchanok Rattan', '6708559', 'IRS127-900', 'IRS127-900', 'B7',
   13.965750445410103, 100.58605796976263, 25, 'ended', false, 'SMPW12',
   '2026-11-09 09:00:00+07', '2026-11-09 10:30:00+07', '09:00', '10:30', 12),
  ('sample-irs-w13', 'sample-mentor', 'Pimchanok Rattan', '6708559', 'IRS127-900', 'IRS127-900', 'B7',
   13.965750445410103, 100.58605796976263, 25, 'ended', false, 'SMPW13',
   '2026-11-16 09:00:00+07', '2026-11-16 10:30:00+07', '09:00', '10:30', 13),
  ('sample-enl-w13', 'sample-mentor', 'Pimchanok Rattan', '6708559', 'ENL126-900', 'ENL126-900', 'B7',
   13.965750445410103, 100.58605796976263, 25, 'ended', false, 'SMPENL',
   '2026-11-16 13:00:00+07', '2026-11-16 14:30:00+07', '13:00', '14:30', 13),
  ('sample-fdn-w13', 'sample-mentor', 'Pimchanok Rattan', '6708559', 'Foundation', 'Foundation', 'B7',
   13.965750445410103, 100.58605796976263, 25, 'ended', false, 'SMPFDN',
   '2026-11-16 11:00:00+07', '2026-11-16 11:30:00+07', '11:00', '11:30', 13)
on conflict (id) do nothing;

insert into presence (
  session_id, user_id, role, display_name, student_code, origin, status,
  distance_m, checked_in_at, checked_out_at
) values
  ('sample-irs-w12', 'sample-nicha', 'student', 'Nicha Somsri (sample)', '66021845', 'thai', 'present', 8,
   '2026-11-09 09:03:00+07', '2026-11-09 10:28:00+07'),
  ('sample-irs-w12', 'sample-thanapol', 'student', 'Thanapol Meechai (sample)', '65097312', 'non-thai', 'present', 12,
   '2026-11-09 09:06:00+07', '2026-11-09 10:25:00+07'),
  ('sample-irs-w13', 'sample-mentor', 'mentor', 'Pimchanok Rattan (sample)', '6708559', null, 'present', 4,
   '2026-11-16 08:58:00+07', '2026-11-16 10:30:00+07'),
  ('sample-irs-w13', 'sample-nicha', 'student', 'Nicha Somsri (sample)', '66021845', 'thai', 'present', 6,
   '2026-11-16 09:02:00+07', '2026-11-16 10:28:00+07'),
  ('sample-irs-w13', 'sample-thanapol', 'student', 'Thanapol Meechai (sample)', '65097312', 'non-thai', 'absent', 40,
   '2026-11-16 09:05:00+07', '2026-11-16 09:20:00+07'),
  ('sample-irs-w13', 'sample-arisa', 'student', 'Arisa Chai (sample)', '6901231', 'thai', 'present', 10,
   '2026-11-16 09:10:00+07', '2026-11-16 10:25:00+07'),
  ('sample-enl-w13', 'sample-jutamas', 'student', 'Jutamas Siri (sample)', '6900102', 'thai', 'present', 9,
   '2026-11-16 13:04:00+07', '2026-11-16 14:20:00+07'),
  ('sample-fdn-w13', 'sample-chen', 'student', 'Chen Junren (sample)', '6906442', 'non-thai', 'present', 7,
   '2026-11-16 11:02:00+07', '2026-11-16 11:28:00+07')
on conflict (session_id, user_id) do nothing;
