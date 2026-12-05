-- Kalling: the owner can mark a sale-ready fix ("what is holding the price back") as started or done, and the
-- advisor confirms a done mark. A mark never changes a figure; numbers change only when the advisor updates the
-- recast and shares a new sale-ready page. Only the portal's own owner can mark; only firm writers can confirm;
-- the owner and the firm can read. Staff helpers and professionals have no access. Apply after 20261125060000.
begin;

create table public.kalling_portal_fix_marks (
 portal_id uuid not null references public.kalling_portals(id),
 key text not null check(key in ('license','owner','customer','recurring','agreements','builders','technicians','addbacks')),
 status text not null check(status in ('Started','Done')),
 note text not null default '' check(length(note)<=500),
 marked_by uuid not null references auth.users(id),
 marked_at timestamptz not null default now(),
 confirmed_by uuid references auth.users(id),
 confirmed_by_name text check(confirmed_by_name is null or length(confirmed_by_name) between 1 and 120),
 confirmed_at timestamptz,
 check((confirmed_at is null)=(confirmed_by is null) and (confirmed_at is null)=(confirmed_by_name is null)),
 check(confirmed_at is null or status='Done'),
 primary key(portal_id,key)
);
alter table public.kalling_portal_fix_marks enable row level security;
create policy portal_fix_marks_read on public.kalling_portal_fix_marks for select to authenticated using(kalling_private.portal_role(portal_id) is not null);
revoke all on public.kalling_portal_fix_marks from public,anon,authenticated;
grant select on public.kalling_portal_fix_marks to authenticated;

-- The owner marks a fix Started or Done, or Clear to remove the mark. Marking again resets any confirmation.
create function public.kalling_portal_fix_mark(p_portal uuid,p_key text,p_status text,p_note text default '') returns void language plpgsql security definer set search_path='' as $$
begin
 perform kalling_private.portal_need(p_portal,array['seller']);
 if p_key is null or p_key not in ('license','owner','customer','recurring','agreements','builders','technicians','addbacks') then raise exception 'That item is not on your sale-ready page.'; end if;
 if p_status='Clear' then delete from public.kalling_portal_fix_marks where portal_id=p_portal and key=p_key; return; end if;
 if p_status is null or p_status not in ('Started','Done') then raise exception 'Choose started or done.'; end if;
 insert into public.kalling_portal_fix_marks(portal_id,key,status,note,marked_by)
  values(p_portal,p_key,p_status,left(trim(coalesce(p_note,'')),500),auth.uid())
 on conflict(portal_id,key) do update set status=excluded.status,note=excluded.note,marked_by=excluded.marked_by,marked_at=now(),confirmed_by=null,confirmed_by_name=null,confirmed_at=null;
end $$;
revoke all on function public.kalling_portal_fix_mark(uuid,text,text,text) from public,anon;
grant execute on function public.kalling_portal_fix_mark(uuid,text,text,text) to authenticated;

-- A firm writer confirms a fix the owner marked Done.
create function public.kalling_portal_fix_confirm(p_portal uuid,p_key text) returns void language plpgsql security definer set search_path='' as $$
declare p public.kalling_portals; n integer; begin
 perform kalling_private.portal_need(p_portal,array['firm-write']);
 select * into p from public.kalling_portals where id=p_portal;
 update public.kalling_portal_fix_marks set confirmed_by=auth.uid(),confirmed_by_name=left(coalesce(nullif(trim(p.help->>'name'),''),kalling_private.actor_name()),120),confirmed_at=now()
  where portal_id=p_portal and key=p_key and status='Done';
 get diagnostics n=row_count;
 if n=0 then raise exception 'The owner has not marked this done.'; end if;
end $$;
revoke all on function public.kalling_portal_fix_confirm(uuid,text) from public,anon;
grant execute on function public.kalling_portal_fix_confirm(uuid,text) to authenticated;
commit;
