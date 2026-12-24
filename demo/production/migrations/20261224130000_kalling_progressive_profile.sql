-- Progressive profile: three fields are enough to exist (name, type, budget) - browsing and the
-- saved-search feed work at once - and the two answers an advisor actually needs (funds, a real
-- background line) are required the first time a buyer requests a company's details, not before.
-- Relaxes the table checks to allow the started state, teaches the save RPC plain-words
-- validation for it, and adds the completeness gate to the access-request RPC. Full profiles
-- saved before this migration are untouched and behave exactly as before.
begin;

-- The started state: empty funds, empty experience. Non-empty values keep the old rules.
do $$ declare c text; begin
 for c in select conname from pg_constraint where conrelid='public.kalling_buyers'::regclass and contype='c' and (pg_get_constraintdef(oid) ilike '%funds%' or pg_get_constraintdef(oid) ilike '%experience%') loop
  execute format('alter table public.kalling_buyers drop constraint %I',c);
 end loop;
end $$;
alter table public.kalling_buyers
 add constraint buyers_funds_progressive check(funds in ('','Under $250K','$250K to $500K','$500K to $1M','$1M to $5M','Over $5M')),
 add constraint buyers_experience_progressive check(experience='' or length(experience) between 30 and 1500);

-- Same as 20261205140000, plus: funds and experience may be empty, validated in plain words.
create or replace function public.kalling_buyer_save_profile(p jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare b uuid; mail text; t text=p->>'timeline'; f text=coalesce(p->>'funds',''); e text=trim(coalesce(p->>'experience','')); begin
 if not kalling_private.buyer_intake_allowed() and not exists(select 1 from public.kalling_buyers where user_id=auth.uid()) then raise exception 'Buyer registration is not open. Contact Kalling for private pilot access.' using errcode='42501';end if;
 select email into mail from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if mail is null then raise exception 'Sign in with a confirmed email first.' using errcode='42501'; end if;
 if t is not null and t not in ('Ready now','Within 6 months','6 to 12 months','Just looking') then raise exception 'Choose when you want to buy.'; end if;
 if f not in ('','Under $250K','$250K to $500K','$500K to $1M','$1M to $5M','Over $5M') then raise exception 'Choose your available funds, or leave it for later.'; end if;
 if e<>'' and length(e)<30 then raise exception 'Tell us briefly about your background (at least 30 characters), or leave it for later.'; end if;
 insert into public.kalling_buyers(user_id,email,name,phone,type,company,funds,financing,experience,regions,max_price,alerts,timeline)
  values(auth.uid(),lower(mail),trim(p->>'name'),left(coalesce(p->>'phone',''),40),p->>'type',left(coalesce(p->>'company',''),160),f,
   coalesce((select array_agg(left(x,40)) from jsonb_array_elements_text(p->'financing') x),'{}'),e,
   coalesce((select array_agg(x) from jsonb_array_elements_text(p->'regions') x),'{}'),greatest(0,coalesce((p->>'maxPrice')::bigint,0)),coalesce((p->>'alerts')::boolean,true),coalesce(t,''))
 on conflict(user_id) do update set name=excluded.name,phone=excluded.phone,type=excluded.type,company=excluded.company,funds=excluded.funds,financing=excluded.financing,experience=excluded.experience,regions=excluded.regions,max_price=excluded.max_price,alerts=excluded.alerts,timeline=case when t is null then public.kalling_buyers.timeline else excluded.timeline end
 returning id into b;
 return b;
end $$;

-- Same as 20261115200805, plus the completeness gate right after the restriction check.
create or replace function public.kalling_buyer_request_access(p_listing uuid,p_signed_name text,p_agreed boolean,p_message text,p_text_hash text) returns void language plpgsql security definer set search_path='' as $$
declare b public.kalling_buyers=kalling_private.my_buyer(); l public.kalling_listings; begin
 if b.id is null then raise exception 'Create a buyer profile before requesting details.'; end if;
 perform 1 from public.kalling_buyers where id=b.id for update;
 if b.status='Restricted' then raise exception 'Your account cannot request new listings. Contact Kalling.'; end if;
 if b.funds='' or length(b.experience)<30 then raise exception 'Two more answers first: your available funds and a few lines about your background. Advisors use them to approve requests quickly.'; end if;
 select * into l from public.kalling_listings where id=p_listing for share;
 if l.status is null or l.status not in ('Live','Under LOI') then raise exception 'This listing is not accepting new requests.'; end if;
 if p_agreed is not true then raise exception 'Agree to the confidentiality terms to continue.'; end if;
 if lower(trim(coalesce(p_signed_name,'')))<>lower(b.name) then raise exception 'Type your full name exactly as it appears on your profile: %.',b.name; end if;
 if p_text_hash is distinct from encode(sha256(convert_to(kalling_private.nda_text(l),'UTF8')),'hex') then raise exception 'The agreement changed or its fingerprint does not match. Reload the listing and review the agreement again.'; end if;
 if exists(select 1 from public.kalling_access where listing_id=p_listing and buyer_id=b.id and status in ('Pending','Approved') and nda->>'version'='kalling-listing-nda-2026-11' and nda->>'textHash'=p_text_hash) then return; end if;
 -- A changed agreement creates a new pending request and requires fresh review.
 update public.kalling_access set status='Withdrawn',decision_note='The agreement changed. A new signed request replaces this version.'
 where listing_id=p_listing and buyer_id=b.id and status in ('Pending','Approved');
 if (select count(*) from public.kalling_access where buyer_id=b.id and created_at>now()-interval '1 day')>=10 then raise exception 'Ten requests per day is the limit. Try again tomorrow.'; end if;
 insert into public.kalling_access(listing_id,buyer_id,nda,message) values(p_listing,b.id,jsonb_build_object('version','kalling-listing-nda-2026-11','textHash',p_text_hash,'signedName',b.name,'signedAt',now()),left(coalesce(p_message,''),1500));
end $$;

-- Permissions unchanged: create or replace keeps existing grants.
commit;
