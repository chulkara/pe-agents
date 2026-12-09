-- Offer round with a deadline (Karan, Dec 8, after The Advisory IB's competitive process): an advisor sets one date by
-- which every approved buyer of a listing makes or revises an offer. Everyone sees the same date; when it passes, new
-- offers and revisions stop until the advisor sets a new date or clears it. Owners see the date and how many offers
-- are in, not who made them. Kalling still shares each offer with the owner as before.
-- Replaces public.kalling_buyer_offer and public.kalling_offer_revise with the same checks plus the deadline.
-- Run once in the Supabase SQL Editor; safe to run again.
begin;

create table if not exists kalling_private.offer_rounds(
  listing_id uuid primary key references public.kalling_listings(id) on delete cascade,
  closes_at timestamptz not null,
  note text not null default '' check(length(note)<=500),
  set_by uuid references auth.users(id) on delete set null,
  set_at timestamptz not null default now());
revoke all on kalling_private.offer_rounds from public,anon,authenticated;

create or replace function kalling_private.round_closed(p_listing uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from kalling_private.offer_rounds where listing_id=p_listing and closes_at<=now()) $$;
revoke all on function kalling_private.round_closed(uuid) from public,anon,authenticated;

-- Advisors with write access set, move or clear the deadline.
create or replace function public.kalling_offer_round_set(p_listing uuid,p_closes_at timestamptz,p_note text default '') returns void language plpgsql security definer set search_path='' as $$
declare st text; begin
 perform kalling_private.need_advisor();
 select status into st from public.kalling_listings where id=p_listing;
 if st is null then raise exception 'Listing not found.'; end if;
 if p_closes_at is null then delete from kalling_private.offer_rounds where listing_id=p_listing; return; end if;
 if st not in ('Live','Under LOI') then raise exception 'Set an offer deadline once the listing is live.'; end if;
 if p_closes_at<now()+interval '1 day' then raise exception 'Give buyers at least a day before the deadline.'; end if;
 if p_closes_at>now()+interval '90 days' then raise exception 'Choose a deadline within 90 days.'; end if;
 insert into kalling_private.offer_rounds(listing_id,closes_at,note,set_by) values(p_listing,p_closes_at,left(trim(coalesce(p_note,'')),500),auth.uid())
 on conflict(listing_id) do update set closes_at=excluded.closes_at,note=excluded.note,set_by=excluded.set_by,set_at=now();
end $$;

-- Advisors and the listing's approved buyers read it. Buyers see the date and the note, not how many offers are in.
create or replace function public.kalling_offer_round(p_listing uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r kalling_private.offer_rounds; adv boolean=kalling_private.advisor_role() is not null; begin
 if auth.uid() is null or not (adv or kalling_private.has_access(p_listing)) then raise exception 'Only advisors and approved buyers can see the offer deadline.' using errcode='42501'; end if;
 select * into r from kalling_private.offer_rounds where listing_id=p_listing;
 if r.listing_id is null then return null; end if;
 return jsonb_build_object('listingId',r.listing_id,'closesAt',r.closes_at,'note',r.note,'open',r.closes_at>now())
   ||case when adv then jsonb_build_object('offers',(select count(*) from public.kalling_offers where listing_id=p_listing and status<>'Withdrawn')) else '{}'::jsonb end;
end $$;

-- The owner sees the deadline and the count of offers on their own company's listings.
create or replace function public.kalling_owner_offer_rounds(p_portal uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p public.kalling_portals; begin
 perform kalling_private.portal_need(p_portal,array['seller','firm-write','firm-read']);select * into p from public.kalling_portals where id=p_portal;
 return coalesce((select jsonb_agg(jsonb_build_object('listingId',r.listing_id,'closesAt',r.closes_at,'open',r.closes_at>now(),
   'offers',(select count(*) from public.kalling_offers o where o.listing_id=r.listing_id and o.status<>'Withdrawn')) order by r.closes_at)
   from kalling_private.offer_rounds r join public.kalling_listing_private lp on lp.listing_id=r.listing_id
   where lp.company_id=p.company_id and p.firm_id=kalling_private.house()),'[]');
end $$;

create or replace function public.kalling_buyer_offer(p_listing uuid,p jsonb) returns void language plpgsql security definer set search_path='' as $$declare b public.kalling_buyers=kalling_private.my_buyer();details jsonb;begin
 if b.id is null or not kalling_private.has_access(p_listing) then raise exception 'Sign the NDA and wait for approval before asking questions or making an offer.' using errcode='42501';end if;
 if (select status from public.kalling_listings where id=p_listing) not in ('Live','Under LOI') then raise exception 'This listing is not accepting offers.';end if;
 if kalling_private.round_closed(p_listing) then raise exception 'The offer deadline has passed. Your advisor can tell you whether the round reopens.';end if;
 details=kalling_private.offer_validate(p);
 insert into public.kalling_offers(listing_id,buyer_id,kind,price,cash_at_close,seller_note,earnout,financing,close_days,conditions,term_details) values(p_listing,b.id,p->>'kind',(p->>'price')::bigint,(p->>'cashAtClose')::bigint,(p->>'sellerNote')::bigint,(p->>'earnout')::bigint,left(coalesce(p->>'financing',''),200),(p->>'closeDays')::int,left(coalesce(p->>'conditions',''),2000),details);
end $$;
create or replace function public.kalling_offer_revise(p_offer uuid,p_version int,p jsonb) returns void language plpgsql security definer set search_path='' as $$declare o public.kalling_offers;details jsonb;begin
 select * into o from public.kalling_offers where id=p_offer for update;
 if o.buyer_id is distinct from (kalling_private.my_buyer()).id or not kalling_private.has_access(o.listing_id) then raise exception 'Only the currently approved buyer can revise this offer.' using errcode='42501';end if;
 if o.current_version<>p_version or o.status in ('Accepted','Withdrawn','Declined') or (select status from public.kalling_listings where id=o.listing_id) not in ('Live','Under LOI') then raise exception 'Open the current active offer.';end if;
 if kalling_private.round_closed(o.listing_id) then raise exception 'The offer deadline has passed. Your advisor can tell you whether the round reopens.';end if;
 details=kalling_private.offer_validate(p);update public.kalling_offers set current_version=current_version+1,kind=p->>'kind',price=(p->>'price')::bigint,cash_at_close=(p->>'cashAtClose')::bigint,seller_note=(p->>'sellerNote')::bigint,earnout=(p->>'earnout')::bigint,financing=left(coalesce(p->>'financing',''),200),close_days=(p->>'closeDays')::int,conditions=left(coalesce(p->>'conditions',''),2000),term_details=details,status='Submitted',updated_at=now() where id=o.id;
end $$;

revoke all on function public.kalling_offer_round_set(uuid,timestamptz,text),public.kalling_offer_round(uuid),public.kalling_owner_offer_rounds(uuid),public.kalling_buyer_offer(uuid,jsonb),public.kalling_offer_revise(uuid,int,jsonb) from public,anon;
grant execute on function public.kalling_offer_round_set(uuid,timestamptz,text),public.kalling_offer_round(uuid),public.kalling_owner_offer_rounds(uuid),public.kalling_buyer_offer(uuid,jsonb),public.kalling_offer_revise(uuid,int,jsonb) to authenticated;

commit;
