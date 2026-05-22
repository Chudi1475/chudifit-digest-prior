create table if not exists digests (
  id bigserial primary key,
  week text not null unique,
  range_start date not null,
  range_end date not null,
  revenue_net numeric not null default 0,
  revenue_gross numeric not null default 0,
  refunds numeric not null default 0,
  transaction_count int not null default 0,
  bookings_scheduled int not null default 0,
  bookings_attended int not null default 0,
  bookings_no_shows int not null default 0,
  reach_total int not null default 0,
  impressions_total int not null default 0,
  profile_views int not null default 0,
  new_followers int not null default 0,
  inquiries_count int not null default 0,
  digest_path text not null,
  flags jsonb not null default '[]'::jsonb,
  raw jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_digests_week on digests (week);
create index if not exists idx_digests_range on digests (range_start, range_end);

create table if not exists client_digests (
  id bigserial primary key,
  week text not null,
  client_name text not null,
  adherence_pct numeric,
  weight_lb numeric,
  body_fat_pct numeric,
  message_count int default 0,
  notes text,
  created_at timestamptz not null default now(),
  unique (week, client_name)
);
create index if not exists idx_client_digests_week on client_digests (week);
create index if not exists idx_client_digests_client on client_digests (client_name);

create table if not exists partner_digests (
  id bigserial primary key,
  week text not null,
  partner_name text not null,
  attributed_reach int default 0,
  attributed_bookings int default 0,
  attributed_revenue numeric default 0,
  notes text,
  created_at timestamptz not null default now(),
  unique (week, partner_name)
);
create index if not exists idx_partner_digests_week on partner_digests (week);

create table if not exists forecasts (
  id bigserial primary key,
  generated_at timestamptz not null default now(),
  generated_for_week text not null,
  metric text not null,
  horizon_weeks int not null,
  point_estimate numeric not null,
  trend_slope numeric,
  vs_target_pct numeric,
  notes text
);
create index if not exists idx_forecasts_week on forecasts (generated_for_week);

create or replace view v_recent_digests as
  select week, range_start, range_end,
         revenue_net, bookings_attended, reach_total,
         flags, created_at
  from digests
  order by range_start desc
  limit 26;
