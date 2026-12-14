-- Apply once to a dedicated Supabase project. Clients cannot update existing snapshots.
create table public.wm_snapshots (
 owner uuid not null references auth.users(id) on delete cascade,
 revision integer not null check (revision>0),
 created_at timestamptz not null default now(),
 ciphertext text not null check (length(ciphertext) between 32 and 8000000),
 primary key(owner,revision)
);
alter table public.wm_snapshots enable row level security;
revoke all on public.wm_snapshots from public, anon, authenticated;
grant select, delete, insert(owner,revision,ciphertext) on public.wm_snapshots to authenticated;
create policy own_snapshots on public.wm_snapshots for all to authenticated
using ((select auth.uid())=owner) with check ((select auth.uid())=owner);

create function public.wm_trim() returns trigger language plpgsql
set search_path = '' as $$
begin
 delete from public.wm_snapshots where owner=new.owner and revision in
 (select revision from public.wm_snapshots where owner=new.owner order by revision desc offset 5);
 return new;
end;
$$;
create trigger trim_history after insert on public.wm_snapshots for each row execute function public.wm_trim();
