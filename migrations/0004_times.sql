alter table class_sessions add column if not exists mentor_gps_lat double precision;
alter table class_sessions add column if not exists mentor_gps_lng double precision;
alter table class_sessions add column if not exists mentor_gps_accuracy double precision;

alter table presence add column if not exists checked_in_at timestamptz;
alter table presence add column if not exists checked_out_at timestamptz;
