-- Advisor view: ordinary names, no "(sample)" labels.
update presence
set display_name = replace(display_name, ' (sample)', '')
where display_name like '% (sample)';

update bookings
set display_name = replace(display_name, ' (sample)', '')
where display_name like '% (sample)';

update class_sessions
set mentor_name = replace(mentor_name, ' (sample)', '')
where mentor_name like '% (sample)';

update duty_spans
set display_name = replace(display_name, ' (sample)', '')
where display_name like '% (sample)';

update presence set display_name = case user_id
  when 'sample-unique-w4' then 'Kanya Phet'
  when 'sample-unique-w5' then 'Min Khant'
  when 'sample-unique-w6' then 'Linh Nguyen'
  when 'sample-unique-w7' then 'Ploy Rungreung'
  when 'sample-unique-w8' then 'Haruto Sato'
  when 'sample-unique-w9' then 'Fah Saelim'
  when 'sample-unique-w10' then 'Mei Chen'
  when 'sample-unique-w11' then 'Bank Suksawat'
  when 'sample-unique-w12' then 'Aisha Rahman'
  when 'sample-unique-w13' then 'Panita Jaidee'
  when 'sample-extra-stu-w4' then 'Siriwan Boonmee'
  when 'sample-extra-stu-w5' then 'Kritsana Deesom'
  when 'sample-extra-stu-w6' then 'Nannalin Pong'
  when 'sample-extra-stu-w7' then 'Thun Chaiyasit'
  when 'sample-extra-stu-w8' then 'Omar Hassan'
  when 'sample-extra-stu-w9' then 'Praew Malai'
  when 'sample-extra-stu-w10' then 'Yuki Tanaka'
  when 'sample-extra-stu-w11' then 'Dao Ritthiron'
  when 'sample-extra-stu-w12' then 'Kenji Mori'
  when 'sample-extra-stu-w13' then 'Wichai Somboon'
  else display_name
end
where user_id like 'sample-unique-%' or user_id like 'sample-extra-stu-%';

update bookings set display_name = case user_id
  when 'sample-book-a' then 'Napatsorn Lee'
  when 'sample-book-b' then 'Phuriwat Kaew'
  when 'sample-book-c' then 'Sofia Alvarez'
  when 'sample-book-d' then 'Daniel Kim'
  else display_name
end
where user_id like 'sample-book-%';

update bookings
set display_name = (array[
  'Kanya Phet', 'Min Khant', 'Linh Nguyen', 'Ploy Rungreung', 'Haruto Sato',
  'Fah Saelim', 'Mei Chen', 'Bank Suksawat', 'Aisha Rahman', 'Panita Jaidee',
  'Siriwan Boonmee', 'Kritsana Deesom', 'Nannalin Pong', 'Thun Chaiyasit',
  'Omar Hassan', 'Praew Malai', 'Yuki Tanaka', 'Dao Ritthiron', 'Kenji Mori', 'Wichai Somboon'
])[1 + (right(student_code, 2)::int % 20)]
where display_name like 'Seat %' and student_code ~ '^[0-9]+$';
