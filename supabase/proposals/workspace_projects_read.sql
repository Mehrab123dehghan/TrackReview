-- Proposal only. Review before applying to the intended Supabase project.
begin;

alter table public.projects enable row level security;
revoke all on public.projects from public, anon, authenticated;
grant select (id, title, description, artist, selected_expert, service_type, genre, budget, status, created, updated)
  on public.projects to authenticated;

drop policy if exists trackreview_read_own_projects on public.projects;
create policy trackreview_read_own_projects on public.projects for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.account_status = 'active'
      and ((projects.artist = p.id and 'artist' = any(p.available_roles))
        or (projects.selected_expert = p.id and 'expert' = any(p.available_roles)))
  )
);

commit;
