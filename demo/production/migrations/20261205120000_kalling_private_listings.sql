-- Private listings: shown only to buyers Kalling invites. A private listing never appears in the public list,
-- search, a signed-out visitor's view or listing alerts. A buyer Kalling invited, or one who already asked for its
-- details, sees it the same way as a public listing (teaser first, details after an approved confidentiality agreement).
begin;

alter table public.kalling_listings add column visibility text not null default 'Public' check(visibility in ('Public','Private'));

create table public.kalling_listing_invites(
 listing_id uuid not null references public.kalling_listings(id) on delete cascade,
 buyer_id uuid not null references public.kalling_buyers(id) on delete cascade,
 invited_at timestamptz not null default now(),
 invited_by uuid not null default auth.uid(),
 invited_by_name text not null default '',
 primary key(listing_id,buyer_id)
);
alter table public.kalling_listing_invites enable row level security;
revoke all on public.kalling_listing_invites from public,anon,authenticated;
grant select on public.kalling_listing_invites to authenticated;
-- Advisors see every invitation; a buyer sees only their own. Writes go through the functions below.
create policy listing_invites_read on public.kalling_listing_invites for select to authenticated
 using(kalling_private.advisor_role() is not null or buyer_id=(kalling_private.my_buyer()).id);

-- Is this listing shared with the signed-in buyer? Invited, or already asked for its details.
create function kalling_private.listing_shared(p_listing uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.kalling_buyers b where b.user_id=auth.uid() and (
  exists(select 1 from public.kalling_listing_invites i where i.listing_id=p_listing and i.buyer_id=b.id)
  or exists(select 1 from public.kalling_access a where a.listing_id=p_listing and a.buyer_id=b.id)))
$$;

drop policy listings_public on public.kalling_listings;
create policy listings_public on public.kalling_listings for select to anon,authenticated using(
 kalling_private.advisor_role() is not null
 or (status in ('Live','Under LOI','Sold') and (visibility='Public' or kalling_private.listing_shared(id))));

-- Asking for details of a private listing needs an invitation. This guards every path that adds a request.
create function kalling_private.access_private_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.kalling_listings l where l.id=new.listing_id and l.visibility='Private')
  and not exists(select 1 from public.kalling_listing_invites i where i.listing_id=new.listing_id and i.buyer_id=new.buyer_id)
  and not exists(select 1 from public.kalling_access a where a.listing_id=new.listing_id and a.buyer_id=new.buyer_id) then
  raise exception 'This listing is not available.' using errcode='42501';
 end if;
 return new;
end $$;
create trigger access_private_guard before insert on public.kalling_access for each row execute function kalling_private.access_private_guard();

-- A listing that has been public stays public: buyers and alerts have already seen it.
create function kalling_private.listing_visibility_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.visibility='Private' and old.visibility='Public' and (old.published_at is not null or old.sample) then
  raise exception 'This listing has already been public, so it cannot be made private. Withdraw it instead.' using errcode='42501';
 end if;
 return new;
end $$;
create trigger listing_visibility_guard before update of visibility on public.kalling_listings for each row execute function kalling_private.listing_visibility_guard();

-- Alerts go out only for public listings.
create or replace function kalling_private.alert_match(p jsonb,l public.kalling_listings) returns boolean language sql immutable set search_path='' as $$
 select l.status='Live' and l.visibility='Public' and not l.sample and l.asking_price>0 and (coalesce((p->>'allRegions')::boolean,false) or p->'regions' ? l.region) and nullif(p->>'maxPrice','')::numeric>0 and l.asking_price<=nullif(p->>'maxPrice','')::numeric and l.asking_price>=coalesce(nullif(p->>'minPrice','')::numeric,0)
$$;

create function public.kalling_listing_set_visibility(p_listing uuid,p_visibility text) returns void language plpgsql security definer set search_path='' as $$
declare l public.kalling_listings; begin
 perform kalling_private.need_advisor();
 if p_visibility is null or p_visibility not in ('Public','Private') then raise exception 'Choose public or private.'; end if;
 select * into l from public.kalling_listings where id=p_listing for update;
 if l.id is null then raise exception 'Listing not found.'; end if;
 if l.visibility=p_visibility then return; end if;
 if l.sample then raise exception 'Sample listings stay public.'; end if;
 if l.status='Sold' then raise exception 'This completed acquisition is an archive.'; end if;
 update public.kalling_listings set visibility=p_visibility,updated_at=now() where id=p_listing;
end $$;

create function public.kalling_listing_invite(p_listing uuid,p_buyer uuid) returns void language plpgsql security definer set search_path='' as $$
declare l public.kalling_listings; b public.kalling_buyers; begin
 perform kalling_private.need_advisor();
 select * into l from public.kalling_listings where id=p_listing for share;
 if l.id is null then raise exception 'Listing not found.'; end if;
 if l.visibility<>'Private' then raise exception 'Only private listings need invitations. Anyone can see a public listing.'; end if;
 if l.status not in ('Draft','Live','Under LOI') then raise exception 'This listing is not open to new buyers.'; end if;
 select * into b from public.kalling_buyers where id=p_buyer;
 if b.id is null then raise exception 'Buyer not found.'; end if;
 if b.status='Restricted' then raise exception 'This buyer is restricted and cannot be invited.'; end if;
 insert into public.kalling_listing_invites(listing_id,buyer_id,invited_by,invited_by_name) values(p_listing,p_buyer,auth.uid(),kalling_private.actor_name()) on conflict do nothing;
end $$;

create function public.kalling_listing_uninvite(p_listing uuid,p_buyer uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform kalling_private.need_advisor();
 if exists(select 1 from public.kalling_access where listing_id=p_listing and buyer_id=p_buyer) then
  raise exception 'This buyer has already asked for details. Decline their request instead.';
 end if;
 delete from public.kalling_listing_invites where listing_id=p_listing and buyer_id=p_buyer;
end $$;

revoke all on function kalling_private.listing_shared(uuid),kalling_private.access_private_guard(),kalling_private.listing_visibility_guard() from public,anon,authenticated;
grant execute on function kalling_private.listing_shared(uuid) to anon,authenticated;
revoke all on function public.kalling_listing_set_visibility(uuid,text),public.kalling_listing_invite(uuid,uuid),public.kalling_listing_uninvite(uuid,uuid) from public,anon;
grant execute on function public.kalling_listing_set_visibility(uuid,text),public.kalling_listing_invite(uuid,uuid),public.kalling_listing_uninvite(uuid,uuid) to authenticated;
commit;
