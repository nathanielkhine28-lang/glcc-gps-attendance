insert into presence (
  session_id, user_id, role, display_name, student_code, origin, status,
  distance_m, checked_in_at, checked_out_at
) values
  ('sample-irs-w4', 'sample-leader', 'admin', 'Siriporn Kaew (sample)', '6601001', null, 'present', 5, '2026-09-07 08:50:00+07', '2026-09-07 10:30:00+07'),
  ('sample-irs-w5', 'sample-leader', 'admin', 'Siriporn Kaew (sample)', '6601001', null, 'present', 5, '2026-09-14 08:50:00+07', '2026-09-14 10:30:00+07'),
  ('sample-irs-w6', 'sample-leader', 'admin', 'Siriporn Kaew (sample)', '6601001', null, 'present', 5, '2026-09-21 08:50:00+07', '2026-09-21 10:30:00+07'),
  ('sample-irs-w7', 'sample-leader', 'admin', 'Siriporn Kaew (sample)', '6601001', null, 'present', 5, '2026-09-28 08:50:00+07', '2026-09-28 10:30:00+07'),
  ('sample-irs-w8', 'sample-leader', 'admin', 'Siriporn Kaew (sample)', '6601001', null, 'present', 5, '2026-10-05 08:50:00+07', '2026-10-05 10:30:00+07'),
  ('sample-irs-w9', 'sample-leader', 'admin', 'Siriporn Kaew (sample)', '6601001', null, 'present', 5, '2026-10-12 08:50:00+07', '2026-10-12 10:30:00+07'),
  ('sample-irs-w10', 'sample-leader', 'admin', 'Siriporn Kaew (sample)', '6601001', null, 'present', 5, '2026-10-19 08:50:00+07', '2026-10-19 10:30:00+07'),
  ('sample-irs-w11', 'sample-leader', 'admin', 'Siriporn Kaew (sample)', '6601001', null, 'present', 5, '2026-10-26 08:50:00+07', '2026-10-26 10:30:00+07'),
  ('sample-irs-w12', 'sample-leader', 'admin', 'Siriporn Kaew (sample)', '6601001', null, 'present', 5, '2026-11-02 08:50:00+07', '2026-11-02 10:30:00+07'),
  ('sample-irs-w13', 'sample-leader', 'admin', 'Siriporn Kaew (sample)', '6601001', null, 'present', 5, '2026-11-09 08:50:00+07', '2026-11-09 10:30:00+07'),
  ('sample-extra-w4', 'sample-leader-2', 'admin', 'Nattapong Dee (sample)', '6601008', null, 'present', 6, '2026-09-07 13:00:00+07', '2026-09-07 14:20:00+07'),
  ('sample-extra-w8', 'sample-leader-2', 'admin', 'Nattapong Dee (sample)', '6601008', null, 'present', 6, '2026-10-05 13:00:00+07', '2026-10-05 14:20:00+07'),
  ('sample-extra-w13', 'sample-leader-2', 'admin', 'Nattapong Dee (sample)', '6601008', null, 'present', 6, '2026-11-09 13:00:00+07', '2026-11-09 14:20:00+07')
on conflict (session_id, user_id) do nothing;
