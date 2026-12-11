-- Offer privacy fixes from Codex's review of #92 (Dec 10). Three functions are re-created; nothing else changes.
-- 1. kalling_offer_versions: a signed-in account with no buyer profile could read any offer's history by its id,
--    because "buyer_id = (no profile)" is NULL in SQL and the access check let NULL through. Access now needs a real
--    advisor role or a real match on the caller's own buyer profile.
-- 2. round_closed: the offer deadline was compared with now(), the time the transaction started. A revision that
--    waited on another transaction's lock could be saved after the deadline. It now uses the clock at the moment of
--    the check, which comes after the offer row is locked.
-- 3. kalling_offer_update: someone who isn't an advisor got "Offer not found." for a made-up id and a different error
--    for a real offer that isn't theirs, which told them which ids exist. Both now get the same error.
-- Needs 20261113062023 and 20261208110000 first. Run once in the Supabase SQL Editor; safe to run again.
begin;

create or replace function public.kalling_offer_versions(p_offer uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$declare o public.kalling_offers;begin
 select * into o from public.kalling_offers where id=p_offer;
 if o.id is null or not (coalesce(kalling_private.advisor_role(),'') in ('owner','admin','analyst','viewer') or coalesce(o.buyer_id=(kalling_private.my_buyer()).id,false)) then raise exception 'Offer access denied.' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',v.offer_id::text||':'||v.version,'offerId',v.offer_id,'version',v.version,'terms',v.terms,'createdAt',v.created_at,'legacy',v.legacy) order by v.version desc) from kalling_private.offer_versions v where v.offer_id=o.id),'[]');end $$;

create or replace function kalling_private.round_closed(p_listing uuid) returns boolean language sql volatile security definer set search_path='' as $$
  select exists(select 1 from kalling_private.offer_rounds where listing_id=p_listing and closes_at<=clock_timestamp()) $$;
revoke all on function kalling_private.round_closed(uuid) from public,anon,authenticated;

create or replace function public.kalling_offer_update(p_offer uuid,p_status text,p_note text) returns void language plpgsql security definer set search_path='' as $$declare o public.kalling_offers;advisor boolean=coalesce(kalling_private.advisor_role(),'') in ('owner','admin','analyst');begin
 select * into o from public.kalling_offers where id=p_offer for update;
 if o.id is null then
  if advisor then raise exception 'Offer not found.';end if;
  raise exception 'You can only withdraw your own open offer.' using errcode='42501';
 end if;
 if p_status='Shared with seller' then perform public.kalling_offer_share(o.id,o.current_version,'');return;end if;
 if p_status='Accepted' then perform public.kalling_offer_accept(o.id,o.current_version,p_note);return;end if;
 if advisor then
  if p_status not in ('Countered','Declined') then raise exception 'Use the current offer workflow.';end if;
  update public.kalling_offers set status=p_status,advisor_note=left(coalesce(p_note,''),1500),updated_at=now() where id=o.id;
 elsif coalesce(o.buyer_id=(kalling_private.my_buyer()).id,false) and p_status='Withdrawn' and o.status not in ('Accepted','Declined') then update public.kalling_offers set status='Withdrawn',updated_at=now() where id=o.id;
 else raise exception 'You can only withdraw your own open offer.' using errcode='42501';end if;
end $$;

revoke all on function public.kalling_offer_versions(uuid),public.kalling_offer_update(uuid,text,text) from public,anon;
grant execute on function public.kalling_offer_versions(uuid),public.kalling_offer_update(uuid,text,text) to authenticated;

commit;
