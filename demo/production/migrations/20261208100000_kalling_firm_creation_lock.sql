-- New firms by invitation only (Karan, Dec 8: nobody but Kalling sees the advisor workspace for now). Before this, any
-- confirmed account could call kalling_create_firm and get an empty firm of its own, and with it the advisor screens.
-- It never reached Kalling's data (advisors are members of the house firm only), but it is closed here.
-- A firm can now be created only by: the owner of Kalling's house firm; an account Karan adds to
-- kalling_private.firm_creators (for example a fictional test account); or anyone on a brand-new project with no firms
-- at all, so a fresh project can still be set up. Everything else about the function is unchanged.
-- Firm creation takes one project-wide lock, so two accounts on an empty project can't both become "the first firm"
-- (Codex review of #83). It also adds kalling_house_firm(), which kalling.co uses to open only Kalling's own firm in the
-- advisor workspace, never another firm an account belongs to (Codex review of #81).
-- Run once in the Supabase SQL Editor; safe to run again.
begin;

create table if not exists kalling_private.firm_creators(
  user_id uuid primary key references auth.users(id) on delete cascade,
  note text not null default '' check(length(note)<=200),
  added_at timestamptz not null default now());
revoke all on kalling_private.firm_creators from public,anon,authenticated;

create or replace function public.kalling_create_firm(p_name text,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare f uuid; begin
 if auth.uid() is null then raise exception 'Sign in first' using errcode='42501'; end if;
 if not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise exception 'Confirm your email first' using errcode='42501'; end if;
 -- One firm is created at a time across the whole project, so the first-firm check below can't race between accounts.
 perform pg_advisory_xact_lock(hashtext('kalling_create_firm'));
 -- Lock identity row to make the per-user free-tier cap race-safe.
 perform 1 from auth.users where id=auth.uid() for update;
 -- New: invitation only, apart from the very first firm on a new project.
 if exists(select 1 from public.kalling_firms)
    and coalesce(kalling_private.role_for(kalling_private.house()),'')<>'owner'
    and not exists(select 1 from kalling_private.firm_creators where user_id=auth.uid())
 then raise exception 'New firms are by invitation only.' using errcode='42501'; end if;
 if (select count(*) from public.kalling_firms where created_by=auth.uid())>=3 then raise exception 'Three-firm pilot limit reached'; end if;
 perform kalling_private.validate_workspace(p_data);
 insert into public.kalling_firms(name,created_by) values(trim(p_name),auth.uid()) returning id into f;
 insert into public.kalling_members(firm_id,user_id,role) values(f,auth.uid(),'owner');
 insert into public.kalling_workspaces(firm_id,data,updated_by) values(f,p_data,auth.uid());
 insert into public.kalling_workspace_versions(firm_id,version,data,actor_id,reason) values(f,1,p_data,auth.uid(),'Created firm workspace');
 insert into public.kalling_audit(firm_id,actor_id,event) values(f,auth.uid(),'firm.created');
 return f;
end $$;
revoke all on function public.kalling_create_firm(text,jsonb) from public,anon;
grant execute on function public.kalling_create_firm(text,jsonb) to authenticated;

-- Kalling's own firm, if the caller is a member of it (any role); otherwise null. The hosted advisor workspace lists and
-- opens only this firm. Other firms' members keep their own data under the existing policies but don't see the screens.
create or replace function public.kalling_house_firm() returns uuid language sql stable security definer set search_path='' as $$
 select case when auth.uid() is not null and kalling_private.role_for(kalling_private.house()) is not null then kalling_private.house() end $$;
revoke all on function public.kalling_house_firm() from public,anon;
grant execute on function public.kalling_house_firm() to authenticated;

commit;
