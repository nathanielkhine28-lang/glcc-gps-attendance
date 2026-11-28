alter table class_sessions add column if not exists qr_token text;
alter table class_sessions add column if not exists qr_prev text;
alter table class_sessions add column if not exists qr_rotated_at timestamptz;
