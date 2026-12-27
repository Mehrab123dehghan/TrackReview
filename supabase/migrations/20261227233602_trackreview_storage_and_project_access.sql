begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trackreview-audio', 'trackreview-audio', false, 52428800, array['audio/mpeg','audio/wav']::text[])
on conflict (id) do update
set public = false, file_size_limit = 52428800,
    allowed_mime_types = array['audio/mpeg','audio/wav']::text[];

drop policy if exists trackreview_audio_insert_own on storage.objects;
create policy trackreview_audio_insert_own
on storage.objects for insert to authenticated
with check (
  bucket_id = 'trackreview-audio'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and name ~ ('^' || (select auth.uid()::text) || '/[0-9a-fA-F-]{36}/track\.(mp3|wav)$')
);

drop policy if exists trackreview_audio_select_own on storage.objects;
create policy trackreview_audio_select_own
on storage.objects for select to authenticated
using (
  bucket_id = 'trackreview-audio'
  and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

alter table public.projects enable row level security;
revoke all on public.projects from public, anon, authenticated;
grant select (id, title, description, artist, selected_expert, service_type, genre, budget, status, created, updated)
on public.projects to authenticated;

drop policy if exists trackreview_read_own_or_assigned_projects on public.projects;
create policy trackreview_read_own_or_assigned_projects
on public.projects for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.account_status = 'active'
      and (
        (projects.artist = p.id and 'artist' = any(p.available_roles))
        or (projects.selected_expert = p.id and 'expert' = any(p.available_roles))
      )
  )
);

create or replace function public.trackreview_create_project(
  p_request_id uuid, p_title text, p_description text, p_genre text,
  p_services text[], p_file_path text, p_file_name text, p_file_type text, p_file_size bigint
) returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_name text;
  v_subscription public.subscriptions;
  v_project public.projects;
  v_existing boolean;
begin
  if v_user is null then raise exception 'Login required'; end if;

  select display_name into v_name from public.profiles
  where id = v_user and account_status = 'active' and 'artist' = any(available_roles);
  if not found then raise exception 'Artist profile unavailable'; end if;

  if p_request_id is null
    or length(trim(coalesce(p_title, ''))) not between 2 and 120
    or length(trim(coalesce(p_description, ''))) not between 20 and 5000
    or length(coalesce(nullif(trim(p_genre), ''), '')) > 80
    or coalesce(cardinality(p_services), 0) not between 1 and 5
    or array_ndims(p_services) is distinct from 1
    or array_lower(p_services, 1) is distinct from 1
    or exists (select 1 from unnest(p_services) as s(value)
      where s.value is null or s.value !~ '[^[:space:]]')
    or length(coalesce(p_services[1], '')) > 80
    or p_file_type is null or p_file_type not in ('mp3', 'wav')
    or p_file_size is null or p_file_size not between 1 and 52428800
    or p_file_path is distinct from v_user::text || '/' || p_request_id::text || '/track.' || p_file_type
    or length(trim(coalesce(p_file_name, ''))) = 0 then
    raise exception 'Invalid project details';
  end if;

  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'trackreview-audio'
      and o.name = p_file_path
      and o.owner_id = v_user::text
  ) then raise exception 'Uploaded audio file not found or not owned by user'; end if;

  select * into v_project from public.projects
  where idempotency_key = p_request_id::text and artist = v_user;
  v_existing := found;

  if not v_existing then
    select * into v_subscription from public.subscriptions
    where user_id = v_user and role = 'artist' and status = 'active'
      and (expires_at is null or expires_at > now())
    for update;
    if not found then raise exception 'Active subscription unavailable'; end if;

    select * into v_project from public.projects
    where idempotency_key = p_request_id::text and artist = v_user;
    v_existing := found;
  end if;

  if v_existing then
    if v_project.id is distinct from p_request_id
      or v_project.title is distinct from trim(p_title)
      or v_project.description is distinct from trim(p_description)
      or v_project.genre is distinct from nullif(trim(p_genre), '')
      or v_project.service_type is distinct from p_services[1]
      or v_project.service_types is distinct from to_jsonb(p_services)
      or v_project.request_type is distinct from 'open' then
      raise exception 'Idempotency request conflict';
    end if;

    if not exists (
      select 1 from public.project_files
      where project = v_project.id and version_number = 1 and uploaded_by = v_user
        and file = p_file_name and storage_path = p_file_path
        and file_type = p_file_type and file_size = p_file_size
    ) then raise exception 'Idempotency file conflict'; end if;
    return v_project.id;
  end if;

  if v_subscription.credits_remaining < 1 then raise exception 'Insufficient project credits'; end if;

  insert into public.projects (
    id, title, description, artist, artist_name, service_type, service_types,
    genre, request_type, status, credits_cost, idempotency_key
  ) values (
    p_request_id, trim(p_title), trim(p_description), v_user, v_name, p_services[1],
    to_jsonb(p_services), nullif(trim(p_genre), ''), 'open', 'pending', 1, p_request_id::text
  );

  insert into public.project_files (
    project, uploaded_by, file, storage_path, file_type, file_size, version_number, version_description
  ) values (
    p_request_id, v_user, p_file_name, p_file_path, p_file_type, p_file_size, 1, 'نسخهٔ اولیه'
  );

  update public.subscriptions set credits_remaining = credits_remaining - 1, updated = now()
  where id = v_subscription.id;

  insert into public.credit_transactions (
    user_id, project, type, amount, description, idempotency_key, is_demo, role, plan_id, subscription
  ) values (
    v_user, p_request_id, 'deduction', -1, 'اعتبار ثبت پروژه',
    'project:' || p_request_id::text, true, 'artist', v_subscription.plan_id, v_subscription.id
  );

  insert into public.project_events (project, actor, event_type, details)
  values (p_request_id, v_user, 'created', jsonb_build_object('request_type', 'open'));
  return p_request_id;
end;
$function$;

revoke all on function public.trackreview_create_project(uuid,text,text,text,text[],text,text,text,bigint) from public, anon, authenticated;
grant execute on function public.trackreview_create_project(uuid,text,text,text,text[],text,text,text,bigint) to authenticated;

commit;
