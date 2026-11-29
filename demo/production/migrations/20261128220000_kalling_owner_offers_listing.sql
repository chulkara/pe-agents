-- Kalling: each offer an owner sees carries the listing it was made on (Codex review of #40).
-- The owner's offer comparison folds away only offers on a listing whose sale has closed, so a
-- backup offer from the finished sale folds with it and an offer on a newer listing stays open.
-- Replaces public.kalling_owner_offers only; the same checks, grants and fields, plus listingId.
create or replace function public.kalling_owner_offers(p_portal uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$declare p public.kalling_portals;begin
 perform kalling_private.portal_need(p_portal,array['seller','firm-write','firm-read']);select * into p from public.kalling_portals where id=p_portal;
 return coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'listingId',o.listing_id,'version',s.version,'terms',v.terms,'legacy',v.legacy,'label',kalling_private.dataroom_label(o.listing_id,o.buyer_id),'verification',kalling_private.verification_badge(o.buyer_id),'receivedAt',v.created_at,'sharedAt',s.shared_at,'note',s.note,
 'status',case when not a.active then 'No longer available' when nullif(v.terms->>'expiresOn','')::date<current_date then 'Expired' when o.status in ('Withdrawn','Declined') then o.status when o.current_version<>s.version then 'Updated terms awaiting advisor review' else o.status end,
 'current',a.active and coalesce(nullif(v.terms->>'expiresOn','')::date>=current_date,true) and o.current_version=s.version and o.status not in ('Withdrawn','Declined'),
 'updatedTermsPending',o.current_version<>s.version,
 'actions',coalesce((select jsonb_agg(jsonb_build_object('offerId',ac.offer_id,'version',ac.version,'listingId',o.listing_id,'kind',ac.kind,'message',ac.message,'at',ac.at) order by ac.at) from kalling_private.offer_owner_actions ac where ac.portal_id=p.id and ac.offer_id=o.id and ac.version=s.version),'[]')) order by s.shared_at)
 from public.kalling_offers o join public.kalling_listing_private lp on lp.listing_id=o.listing_id
 join public.kalling_listings li on li.id=o.listing_id join public.kalling_buyers b on b.id=o.buyer_id
 join lateral(select * from kalling_private.offer_shares sh where sh.offer_id=o.id order by sh.shared_at desc,sh.id desc limit 1) s on true
 join kalling_private.offer_versions v on v.offer_id=o.id and v.version=s.version
 cross join lateral(select b.status<>'Restricted' and li.status in ('Live','Under LOI') and exists(select 1 from public.kalling_access ac where ac.listing_id=o.listing_id and ac.buyer_id=b.id and ac.status='Approved') active) a
 where lp.company_id=p.company_id and p.firm_id=kalling_private.house()),'[]');
end $$;
