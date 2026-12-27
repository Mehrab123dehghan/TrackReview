-- Proposal only. Review and apply explicitly in the intended environment.
-- Existing auth.users rows require a separate, verified profile backfill.
begin;

create or replace function public.trackreview_create_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  chosen_username text := lower(trim(new.raw_user_meta_data ->> 'username'));
  chosen_name text := trim(new.raw_user_meta_data ->> 'display_name');
  chosen_role text := new.raw_user_meta_data ->> 'requested_role';
begin
  if chosen_username is null or chosen_username !~ '^[a-z0-9_-]{3,24}$'
     or chosen_name is null or length(chosen_name) not between 2 and 100
     or chosen_role is null or chosen_role not in ('artist', 'expert') then
    raise exception 'Invalid TrackReview registration details';
  end if;
  insert into public.profiles (id, username, display_name, active_role, available_roles, account_status)
  values (new.id, chosen_username, chosen_name, chosen_role, array[chosen_role], 'active');
  return new;
end;
$$;

revoke all on function public.trackreview_create_profile() from public, anon, authenticated;
drop trigger if exists trackreview_create_profile on auth.users;
create trigger trackreview_create_profile after insert on auth.users
  for each row execute function public.trackreview_create_profile();

create or replace function public.trackreview_touch_profile()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated := now();
  return new;
end;
$$;
revoke all on function public.trackreview_touch_profile() from public, anon, authenticated;
drop trigger if exists trackreview_touch_profile on public.profiles;
create trigger trackreview_touch_profile before update on public.profiles
  for each row execute function public.trackreview_touch_profile();

-- Users can activate either supported workspace for their own active account.
-- Role, status and legacy_id are never directly writable by the client.
create or replace function public.trackreview_set_workspace(p_role text, p_activate boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_profile public.profiles;
begin
  if auth.uid() is null or p_role is null or p_role not in ('artist', 'expert') then
    raise exception 'Invalid workspace';
  end if;
  select * into current_profile from public.profiles where id = auth.uid() for update;
  if not found or current_profile.account_status <> 'active' then
    raise exception 'Account unavailable';
  end if;
  if not (p_role = any(current_profile.available_roles)) then
    if not coalesce(p_activate, false) then raise exception 'Workspace not available'; end if;
    update public.profiles set available_roles = array_append(available_roles, p_role), active_role = p_role
      where id = auth.uid();
  else
    update public.profiles set active_role = p_role where id = auth.uid();
  end if;

  -- Also repair a missing role profile when switching to an existing role.
  -- The unique constraint on "user" prevents duplicates, including concurrent calls.
  if p_role = 'artist' then
    insert into public.artist_profiles ("user", biography, preferred_genres, social_links, preferred_services)
    values (current_profile.id, '', '[]'::jsonb, '{}'::jsonb, '[]'::jsonb)
    on conflict ("user") do nothing;
  else
    insert into public.expert_profiles (
      "user", display_name, professional_title, biography, specialties,
      music_genres, portfolio_items, service_prices, services,
      accepting_requests, profile_visibility
    )
    values (
      current_profile.id, current_profile.display_name, '', '', array[]::text[],
      '[]'::jsonb, '[]'::jsonb, '{}'::jsonb, '[]'::jsonb,
      false, 'private'
    )
    on conflict ("user") do nothing;
  end if;
end;
$$;
revoke all on function public.trackreview_set_workspace(text, boolean) from public, anon, authenticated;
grant execute on function public.trackreview_set_workspace(text, boolean) to authenticated;

revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
drop policy if exists trackreview_read_own_profile on public.profiles;
create policy trackreview_read_own_profile on public.profiles for select to authenticated
  using (id = auth.uid());
drop policy if exists trackreview_update_own_name on public.profiles;
create policy trackreview_update_own_name on public.profiles for update to authenticated
  using (id = auth.uid() and account_status = 'active')
  with check (id = auth.uid() and account_status = 'active');

commit;
