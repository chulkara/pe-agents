-- Kalling: the anonymity rules hold for every listing anyone can read, not only at the moment of publishing.
-- Security audit, Dec 4 (medium): migration 008 checked the public text only when a listing went Live, so an advisor
-- could later save identifying text on a Live or Under LOI listing, or move a Draft straight to Under LOI, and
-- anonymous visitors could read it. Two triggers now enforce the rule on every write:
--  1. On kalling_listings: a non-sample listing that is Live, Under LOI or Sold must pass anonymity_problems against
--     its confidential details whenever its status or public text changes; and a Draft can only become Live (with
--     the publish checks in kalling_listing_set_status) or Withdrawn.
--  2. On kalling_listing_private: changing the business name, town, website or owner name of a public listing
--     re-checks its public text.
-- Sample listings are fictional and are left alone. Apply after 008 and 20261113151704.
begin;

create function kalling_private.listing_public_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare s public.kalling_listing_private; problems text[]; begin
 if new.sample then return new; end if;
 if tg_op='UPDATE' and old.status='Draft' and new.status not in ('Draft','Live','Withdrawn') then
  raise exception 'Publish the listing before moving it to %.',new.status; end if;
 if new.status not in ('Live','Under LOI','Sold') then return new; end if;
 if tg_op='UPDATE' and new.status is not distinct from old.status
  and (new.headline,new.summary,new.reason,new.highlights,new.growth) is not distinct from (old.headline,old.summary,old.reason,old.highlights,old.growth) then return new; end if;
 select * into s from public.kalling_listing_private where listing_id=new.id;
 problems=kalling_private.anonymity_problems(coalesce(new.headline,'')||' '||coalesce(new.summary,'')||' '||coalesce(new.reason,'')||' '||array_to_string(coalesce(new.highlights,'{}'),' ')||' '||array_to_string(coalesce(new.growth,'{}'),' '),s.business_name,s.city,s.website,s.owner_name);
 if cardinality(problems)>0 then raise exception 'The public text mentions “%”. Remove it so the business stays anonymous.',problems[1]; end if;
 return new;
end $$;
create trigger listing_public_guard before insert or update on public.kalling_listings for each row execute function kalling_private.listing_public_guard();

create function kalling_private.listing_private_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare l public.kalling_listings; problems text[]; begin
 if (new.business_name,new.city,new.website,new.owner_name) is not distinct from (old.business_name,old.city,old.website,old.owner_name) then return new; end if;
 select * into l from public.kalling_listings where id=new.listing_id;
 if l.id is null or l.sample or l.status not in ('Live','Under LOI','Sold') then return new; end if;
 problems=kalling_private.anonymity_problems(coalesce(l.headline,'')||' '||coalesce(l.summary,'')||' '||coalesce(l.reason,'')||' '||array_to_string(coalesce(l.highlights,'{}'),' ')||' '||array_to_string(coalesce(l.growth,'{}'),' '),new.business_name,new.city,new.website,new.owner_name);
 if cardinality(problems)>0 then raise exception 'The public text mentions “%”. Remove it so the business stays anonymous.',problems[1]; end if;
 return new;
end $$;
create trigger listing_private_guard before update on public.kalling_listing_private for each row execute function kalling_private.listing_private_guard();

revoke all on function kalling_private.listing_public_guard(),kalling_private.listing_private_guard() from public,anon,authenticated;
commit;
