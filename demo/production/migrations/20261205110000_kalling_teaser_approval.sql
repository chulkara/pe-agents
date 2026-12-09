-- Kalling: the owner approves the public teaser before a listing goes live (Dec 5, after Iconic's anonymous profile
-- review). The advisor sends the exact public text to the owner's portal as a review of kind 'teaser' (reusing the
-- memorandum review from 011). When the listing's company has an active owner portal with a signed-in owner,
-- kalling_listing_set_status refuses to publish until the latest teaser review is Approved and matches the
-- listing's current headline, summary, reason, highlights, growth, asking price, revenue and SDE.
-- Listings with no owner on a portal publish as before. Apply after 008 and 011.
begin;

alter table public.kalling_portal_reviews drop constraint kalling_portal_reviews_kind_check;
alter table public.kalling_portal_reviews add constraint kalling_portal_reviews_kind_check check(kind in ('cim','teaser'));

create function kalling_private.teaser_text(p_sections jsonb,p_key text) returns text language sql immutable set search_path='' as $$
 select x->>'text' from jsonb_array_elements(p_sections) x where x->>'key'=p_key limit 1
$$;
-- True when an approved review covers exactly this listing's public text and figures.
create function kalling_private.teaser_matches(p_sections jsonb,l public.kalling_listings) returns boolean language sql stable set search_path='' as $$
 select kalling_private.teaser_text(p_sections,'headline') is not distinct from l.headline
  and kalling_private.teaser_text(p_sections,'summary') is not distinct from l.summary
  and kalling_private.teaser_text(p_sections,'reason') is not distinct from l.reason
  and kalling_private.teaser_text(p_sections,'highlights') is not distinct from array_to_string(coalesce(l.highlights,'{}'),E'\n')
  and kalling_private.teaser_text(p_sections,'growth') is not distinct from array_to_string(coalesce(l.growth,'{}'),E'\n')
  and exists(select 1 from jsonb_array_elements(p_sections) x where x->>'key'='figures'
   and (x->'values'->>'askingPrice')::numeric=l.asking_price and (x->'values'->>'revenue')::numeric=l.revenue and (x->'values'->>'sde')::numeric=l.sde)
$$;

-- Same as 008, plus the owner's approval when the owner is on a portal.
create or replace function public.kalling_listing_set_status(p_listing uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare l public.kalling_listings; s public.kalling_listing_private; problems text[]; pt uuid; rv public.kalling_portal_reviews; begin
 perform kalling_private.need_advisor();
 select * into l from public.kalling_listings where id=p_listing for update;select * into s from public.kalling_listing_private where listing_id=p_listing;
 if p_status='Live' then
  if length(l.headline)<12 or length(l.summary)<120 or l.asking_price<=0 or l.revenue<=0 or l.sde<=0 or cardinality(l.highlights)<3 then raise exception 'Complete the headline, a 120-character summary, price, revenue, SDE and three highlights before publishing.'; end if;
  problems=kalling_private.anonymity_problems(l.headline||' '||l.summary||' '||l.reason||' '||array_to_string(l.highlights,' ')||' '||array_to_string(l.growth,' '),s.business_name,s.city,s.website,s.owner_name);
  if cardinality(problems)>0 then raise exception 'The public text mentions “%”. Remove it so the business stays anonymous.',problems[1]; end if;
  if not l.sample and nullif(s.company_id,'') is not null then
   select p.id into pt from public.kalling_portals p where p.firm_id=kalling_private.house() and p.company_id=s.company_id and p.status='Active' and p.seller_id is not null;
   if pt is not null then
    select * into rv from public.kalling_portal_reviews where portal_id=pt and kind='teaser' and status<>'Withdrawn' order by version desc,created_at desc limit 1;
    if rv.id is null or rv.status<>'Approved' or not kalling_private.teaser_matches(rv.sections,l) then
     raise exception 'The owner has not approved this public text yet. Send it to their portal, then publish once they approve.'; end if;
   end if;
  end if;
 end if;
 update public.kalling_listings set status=p_status,published_at=case when p_status='Live' then coalesce(published_at,now()) else published_at end,updated_at=now() where id=p_listing;
end $$;

revoke all on function kalling_private.teaser_text(jsonb,text),kalling_private.teaser_matches(jsonb,public.kalling_listings) from public,anon,authenticated;
commit;
