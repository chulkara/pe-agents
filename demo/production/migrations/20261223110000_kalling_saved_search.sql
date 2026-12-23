-- Saved-search feed: the buyer's box grows from regions + price to the directory's full
-- filter set (kind of work, minimum SDE, recurring revenue, seller financing, real estate).
-- Replaces the matcher and the preference-save RPC so cloud alerts and the in-app feed
-- apply the same box. The matcher keeps every earlier guard: live, public visibility
-- (migration 20261205120000), not a sample, price disclosed. Preferences saved before this migration have none of the new keys;
-- every new test treats a missing key as "no constraint", so old boxes keep matching
-- exactly as they did.

create or replace function kalling_private.alert_match(p jsonb,l public.kalling_listings) returns boolean language sql immutable set search_path='' as $$
 select l.status='Live' and l.visibility='Public' and not l.sample and l.asking_price>0
  and (coalesce((p->>'allRegions')::boolean,false) or p->'regions' ? l.region)
  and nullif(p->>'maxPrice','')::numeric>0 and l.asking_price<=nullif(p->>'maxPrice','')::numeric and l.asking_price>=coalesce(nullif(p->>'minPrice','')::numeric,0)
  and (nullif(p->>'focus','') is null or l.focus=p->>'focus')
  and (coalesce(nullif(p->>'minSde','')::numeric,0)<=0 or l.sde>=nullif(p->>'minSde','')::numeric)
  and (not coalesce((p->>'recurringOnly')::boolean,false) or l.recurring_pct>=50)
  and (not coalesce((p->>'sellerFinancing')::boolean,false) or l.seller_financing)
  and (not coalesce((p->>'realEstate')::boolean,false) or l.real_estate='Real estate available')
$$;

create or replace function public.kalling_alert_preferences(p jsonb default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.kalling_buyers=kalling_private.my_buyer();old jsonb;out jsonb;lo numeric;hi numeric;sde numeric;f text;fo text;rs jsonb;begin
 if b.id is null then raise exception 'Create a confirmed buyer profile first.' using errcode='42501';end if;
 perform 1 from public.kalling_buyers where id=b.id for update;select preference into old from kalling_private.alert_preferences where buyer_id=b.id;
 if p is null then return coalesce(old,jsonb_build_object('buyerId',b.id,'version',0,'frequency','Off','regions','[]'::jsonb,'allRegions',false,'minPrice',null,'maxPrice',null,'focus',null,'minSde',null,'recurringOnly',false,'sellerFinancing',false,'realEstate',false,'consentAt',null,'token','','updatedAt',''));end if;
 lo=nullif(p->>'minPrice','')::numeric;hi=nullif(p->>'maxPrice','')::numeric;sde=nullif(p->>'minSde','')::numeric;f=p->>'frequency';fo=nullif(p->>'focus','');rs=coalesce(p->'regions','[]');
 if f is null or f not in ('Off','Individual alerts','Daily digest','Weekly digest') or lo<0 or hi<0 or lo>hi or lo<>trunc(lo) or hi<>trunc(hi) or lo>1e12 or hi>1e12 or lo::text='NaN' or hi::text='NaN' then raise exception 'Choose a frequency and valid whole-dollar price boundaries.';end if;
 if sde<0 or sde<>trunc(sde) or sde>1e12 or sde::text='NaN' then raise exception 'Use whole-dollar minimum earnings.';end if;
 if fo is not null and fo not in ('Residential service & replacement','Commercial HVAC/R','Residential & commercial','Refrigeration & controls') then raise exception 'Choose a real kind of work, or leave it open.';end if;
 if jsonb_typeof(rs)<>'array' or exists(select 1 from jsonb_array_elements_text(rs) r where r not in ('North Jersey','Central Jersey','South Jersey','Jersey Shore','New York City','Long Island','Hudson Valley','Westchester & Rockland')) then raise exception 'Choose a NJ/NY region.';end if;
 if f<>'Off' and (coalesce((p->>'consent')::boolean,false) is not true or hi is null or hi<=0 or (not coalesce((p->>'allRegions')::boolean,false) and jsonb_array_length(rs)=0)) then raise exception 'Confirm consent, regions and maximum asking price.';end if;
 out=jsonb_build_object('buyerId',b.id,'version',coalesce((old->>'version')::int,0)+1,'frequency',f,'regions',rs,'allRegions',coalesce((p->>'allRegions')::boolean,false),'minPrice',lo,'maxPrice',hi,
  'focus',fo,'minSde',sde,'recurringOnly',coalesce((p->>'recurringOnly')::boolean,false),'sellerFinancing',coalesce((p->>'sellerFinancing')::boolean,false),'realEstate',coalesce((p->>'realEstate')::boolean,false),
  'consentAt',case when f<>'Off' then now() end,'updatedAt',now(),'token',coalesce(old->>'token',replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','')));
 insert into kalling_private.alert_preferences values(b.id,out) on conflict(buyer_id) do update set preference=excluded.preference;
 update kalling_private.alert_outbox set status='Suppressed',lease=null,lease_until=null,notice='Preferences changed.' where buyer_id=b.id and status in ('Awaiting review','Approved','Sending','Failed');
 perform kalling_private.alert_refresh();return out;
end $$;

-- Permissions are unchanged: create or replace keeps the owner and existing grants, and
-- kalling_alert_preferences still runs only for a confirmed buyer via my_buyer().
