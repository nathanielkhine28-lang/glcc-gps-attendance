create table if not exists booking_slots (
  id text primary key,
  mentor_user_id text not null,
  mentor_name text not null,
  mentor_code text not null,
  course_code text not null,
  week_no integer not null,
  term text not null,
  slot_date date not null,
  start_time text not null,
  end_time text not null,
  table_label text not null,
  seats integer not null check (seats between 1 and 20),
  session_id text,
  created_at timestamptz not null default now()
);

create table if not exists bookings (
  id text primary key,
  slot_id text not null references booking_slots (id),
  user_id text not null,
  student_code text not null,
  display_name text not null,
  origin text,
  status text not null check (status in ('booked', 'cancelled')),
  created_at timestamptz not null default now()
);

create unique index if not exists bookings_slot_user_idx on bookings (slot_id, user_id);

insert into booking_slots (
  id, mentor_user_id, mentor_name, mentor_code, course_code, week_no, term,
  slot_date, start_time, end_time, table_label, seats
) values
  ('sample-slot-t1', 'sample-mentor', 'Pimchanok Rattan', '6708559', 'IRS127-900', 13, '1/2026', '2026-11-23', '09:00', '10:00', 'Table 1', 5),
  ('sample-slot-t2', 'sample-mentor', 'Pimchanok Rattan', '6708559', 'ENL126-900', 13, '1/2026', '2026-11-24', '13:00', '14:00', 'Table 2', 4),
  ('sample-slot-t3', 'sample-mentor', 'Anong Srisai', '6704418', 'ILE125-900', 13, '1/2026', '2026-11-25', '10:00', '11:00', 'Table 3', 6)
on conflict (id) do nothing;

insert into bookings (id, slot_id, user_id, student_code, display_name, origin, status) values
  ('sample-book-nicha', 'sample-slot-t1', 'sample-nicha', '66021845', 'Nicha Somsri (sample)', 'thai', 'booked'),
  ('sample-book-thanapol', 'sample-slot-t1', 'sample-thanapol', '65097312', 'Thanapol Meechai (sample)', 'non-thai', 'booked'),
  ('sample-book-a', 'sample-slot-t2', 'sample-book-a', '6901001', 'Student A (sample)', 'thai', 'booked'),
  ('sample-book-b', 'sample-slot-t2', 'sample-book-b', '6901002', 'Student B (sample)', 'thai', 'booked'),
  ('sample-book-c', 'sample-slot-t2', 'sample-book-c', '6901003', 'Student C (sample)', 'non-thai', 'booked'),
  ('sample-book-d', 'sample-slot-t2', 'sample-book-d', '6901004', 'Student D (sample)', 'non-thai', 'booked')
on conflict (id) do nothing;
