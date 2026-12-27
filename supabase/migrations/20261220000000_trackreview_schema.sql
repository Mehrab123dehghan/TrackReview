-- TrackReview schema only. No data, policies, storage buckets or workflow functions.
-- profiles replaces the PocketBase auth collection and uses the auth.users UUID.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  legacy_id text unique,
  username varchar(80) not null unique check (username ~ '^[a-zA-Z0-9_-]{3,80}$'),
  display_name varchar(100) not null check (length(trim(display_name)) > 0),
  active_role text not null check (active_role in ('artist', 'expert')),
  available_roles text[] not null check (
    cardinality(available_roles) between 1 and 2
    and array_position(available_roles, null) is null
    and available_roles <@ array['artist', 'expert']::text[]
    and (cardinality(available_roles) = 1 or available_roles @> array['artist', 'expert']::text[])
  ),
  account_status text not null check (account_status in ('active', 'suspended')),
  avatar text,
  avatar_storage_path text,
  created timestamptz not null default now(),
  updated timestamptz not null default now(),
  constraint profiles_active_role_available check (active_role = any(available_roles))
);

create table public.artist_profiles (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  "user" uuid not null unique references public.profiles(id) on delete cascade,
  biography varchar(3000),
  preferred_genres jsonb,
  social_links jsonb,
  preferred_services jsonb,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.expert_profiles (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  "user" uuid not null unique references public.profiles(id) on delete cascade,
  display_name varchar(100) not null check (length(trim(display_name)) > 0),
  professional_title varchar(120),
  biography varchar(5000),
  specialties text[] check (specialties <@ array['Mixing', 'Mastering', 'Vocal', 'Bass', 'Kick', 'EQ', 'Stereo', 'Arrangement', 'Other']::text[]),
  music_genres jsonb,
  portfolio_items jsonb,
  service_prices jsonb,
  services jsonb,
  accepting_requests boolean not null default false,
  profile_visibility text not null check (profile_visibility in ('private', 'public')),
  average_rating numeric not null default 0 check (average_rating between 0 and 5),
  completed_projects integer not null default 0 check (completed_projects >= 0),
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  title varchar(120) not null check (length(trim(title)) > 0),
  description varchar(5000) not null check (length(trim(description)) > 0),
  artist uuid not null references public.profiles(id) on delete restrict,
  artist_name varchar(100) not null check (length(trim(artist_name)) > 0),
  selected_expert uuid references public.profiles(id) on delete restrict,
  expert_name varchar(100),
  service_type varchar(80) not null check (length(trim(service_type)) > 0),
  service_types jsonb,
  genre varchar(80),
  budget numeric not null default 0 check (budget >= 0 and budget < 'Infinity'::numeric),
  request_type text not null check (request_type in ('direct', 'open')),
  status text not null check (status in ('pending', 'accepted', 'in_progress', 'waiting_for_customer', 'delivered', 'revision_requested', 'completed', 'rejected', 'cancelled')),
  credits_cost integer not null default 0 check (credits_cost >= 0),
  idempotency_key varchar(120),
  accepted_at timestamptz,
  delivered_at timestamptz,
  completed_at timestamptz,
  created timestamptz not null default now(),
  updated timestamptz not null default now(),
  check (request_type <> 'direct' or selected_expert is not null),
  check (request_type <> 'open' or status <> 'pending' or selected_expert is null),
  check (status not in ('accepted', 'in_progress', 'waiting_for_customer', 'delivered', 'revision_requested', 'completed') or selected_expert is not null)
);

create table public.project_files (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  project uuid not null references public.projects(id) on delete restrict,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  file text not null check (length(file) > 0),
  storage_path text,
  file_type text not null check (file_type in ('mp3', 'wav')),
  file_size bigint not null check (file_size between 1 and 52428800),
  version_number integer not null default 1 check (version_number >= 1),
  version_description varchar(500),
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.project_offers (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  project uuid not null references public.projects(id) on delete restrict,
  expert uuid not null references public.profiles(id) on delete restrict,
  expert_name varchar(100) not null check (length(trim(expert_name)) > 0),
  proposed_price numeric not null default 0 check (proposed_price >= 0 and proposed_price < 'Infinity'::numeric),
  message varchar(2000) not null check (length(trim(message)) > 0),
  status text not null check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  service_types jsonb,
  created timestamptz not null default now(),
  updated timestamptz not null default now(),
  unique (project, expert)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  project uuid not null references public.projects(id) on delete restrict,
  sender uuid not null references public.profiles(id) on delete restrict,
  message varchar(4000) not null check (length(trim(message)) > 0),
  attachment text,
  attachment_storage_path text,
  read_at timestamptz,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  project uuid not null references public.projects(id) on delete restrict,
  expert uuid not null references public.profiles(id) on delete restrict,
  category text not null check (category in ('Mixing', 'Mastering', 'Vocal', 'Bass', 'Kick', 'EQ', 'Stereo', 'Arrangement', 'Other')),
  title varchar(160) not null check (length(trim(title)) > 0),
  description varchar(4000) not null check (length(trim(description)) > 0),
  "timestamp" varchar(20),
  suggested_fix varchar(3000) not null check (length(trim(suggested_fix)) > 0),
  service_types jsonb,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  recipient uuid not null references public.profiles(id) on delete restrict,
  actor uuid references public.profiles(id) on delete set null,
  project uuid references public.projects(id) on delete set null,
  type varchar(50) not null check (length(trim(type)) > 0),
  title varchar(160) not null check (length(trim(title)) > 0),
  description varchar(500),
  is_read boolean not null default false,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  -- PocketBase calls this field artist even for expert subscriptions.
  user_id uuid not null references public.profiles(id) on delete restrict,
  plan_name varchar(80) not null check (length(trim(plan_name)) > 0),
  status text not null check (status in ('active', 'expired', 'cancelled')),
  credits_total integer not null default 0 check (credits_total >= 0),
  credits_remaining integer not null default 0 check (credits_remaining >= 0),
  started_at timestamptz,
  expires_at timestamptz,
  is_demo boolean not null default false,
  role varchar(20) check (role in ('artist', 'expert')),
  plan_id varchar(40),
  monthly_project_credits integer not null default 0 check (monthly_project_credits between 0 and 1000),
  price_toman numeric not null default 0 check (price_toman between 0 and 1000000000),
  created timestamptz not null default now(),
  updated timestamptz not null default now(),
  check (status <> 'active' or role is not null),
  check (credits_remaining <= credits_total)
);

create table public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  -- Maps to the PocketBase artist relation for both roles.
  user_id uuid not null references public.profiles(id) on delete restrict,
  project uuid references public.projects(id) on delete set null,
  type text not null check (type in ('allocation', 'deduction', 'refund', 'adjustment')),
  amount bigint not null,
  description varchar(300) not null check (length(trim(description)) > 0),
  idempotency_key varchar(120) not null unique check (length(trim(idempotency_key)) > 0),
  is_demo boolean not null default false,
  role varchar(20) check (role in ('artist', 'expert')),
  plan_id varchar(40),
  amount_toman numeric not null default 0 check (amount_toman between 0 and 1000000000),
  subscription uuid references public.subscriptions(id) on delete set null,
  created timestamptz not null default now(),
  updated timestamptz not null default now(),
  check (
    (type = 'allocation' and amount >= 0)
    or (type = 'deduction' and amount < 0)
    or (type = 'refund' and amount > 0)
    or type = 'adjustment'
  )
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  project uuid not null unique references public.projects(id) on delete restrict,
  artist uuid not null references public.profiles(id) on delete restrict,
  expert uuid not null references public.profiles(id) on delete restrict,
  rating integer not null check (rating between 1 and 5),
  comment varchar(2000),
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.project_events (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  project uuid not null references public.projects(id) on delete restrict,
  actor uuid references public.profiles(id) on delete set null,
  event_type varchar(60) not null check (length(trim(event_type)) > 0),
  details jsonb,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create index idx_profiles_active_role on public.profiles (active_role);
create index idx_expert_profiles_visibility on public.expert_profiles (profile_visibility);
create index idx_projects_artist_status on public.projects (artist, status);
create index idx_projects_expert_status on public.projects (selected_expert, status);
create index idx_projects_public_market on public.projects (request_type, status);
create unique index idx_projects_idempotency_key on public.projects (idempotency_key)
  where idempotency_key is not null and idempotency_key <> '';
create index idx_project_files_project_version on public.project_files (project, version_number);
create index idx_project_files_uploader on public.project_files (uploaded_by);
create unique index idx_project_offer_one_accepted on public.project_offers (project) where status = 'accepted';
create index idx_project_offers_expert on public.project_offers (expert);
create index idx_messages_project_created on public.messages (project, created);
create index idx_messages_sender on public.messages (sender);
create index idx_feedback_project_created on public.feedback (project, created);
create index idx_feedback_expert on public.feedback (expert);
create index idx_notifications_recipient_read on public.notifications (recipient, is_read, created);
create index idx_notifications_project on public.notifications (project);
create index idx_notifications_actor on public.notifications (actor);
create index idx_subscriptions_user_status on public.subscriptions (user_id, status);
create index idx_subscriptions_user_role_status on public.subscriptions (user_id, role, status);
create unique index idx_subscriptions_one_active_role on public.subscriptions (user_id, role) where status = 'active';
create index idx_credit_transactions_user_created on public.credit_transactions (user_id, created);
create index idx_credit_transactions_project on public.credit_transactions (project);
create index idx_credit_transactions_subscription on public.credit_transactions (subscription);
create index idx_reviews_expert_created on public.reviews (expert, created);
create index idx_reviews_artist on public.reviews (artist);
create index idx_project_events_project_created on public.project_events (project, created);
create index idx_project_events_actor on public.project_events (actor);

-- Deny client access until explicit grants and reviewed RLS policies are added.
alter table public.profiles enable row level security;
alter table public.artist_profiles enable row level security;
alter table public.expert_profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_files enable row level security;
alter table public.project_offers enable row level security;
alter table public.messages enable row level security;
alter table public.feedback enable row level security;
alter table public.notifications enable row level security;
alter table public.subscriptions enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.reviews enable row level security;
alter table public.project_events enable row level security;

revoke all on table public.profiles, public.artist_profiles, public.expert_profiles,
  public.projects, public.project_files, public.project_offers, public.messages,
  public.feedback, public.notifications, public.subscriptions, public.credit_transactions,
  public.reviews, public.project_events from public, anon, authenticated;
