-- Kalling: buyer listing alerts and lender introductions link to kalling.co, the firm's own domain.
-- The old chulkara.github.io/pe-agents links redirect there once the domain is live, so drafts made before this still work.
-- Replaces kalling_private.alert_payload and public.kalling_intro_change only; no table, grant or data changes.
create or replace function kalling_private.alert_payload(b public.kalling_buyers,p jsonb,items jsonb) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('buyerId',b.id,'preferenceVersion',(p->>'version')::int,'recipient',b.email,'items',items,'subject',case when jsonb_array_length(items)=1 then 'HVAC listing: '||(items->0->>'number') else 'HVAC listings matching your search' end,'text',(select string_agg((i->>'number')||': '||(i->>'headline')||E'\n'||(i->>'region')||'. Asking price: $'||trim(to_char((i->>'askingPrice')::numeric,'FM999,999,999,999,990'))||E'\n'||(i->>'summary')||E'\n'||(i->>'reason')||E'\nhttps://kalling.co/#/listings/'||(i->>'number'),E'\n\n' order by n) from jsonb_array_elements(items) with ordinality a(i,n))||E'\n\nMore public results: https://kalling.co/#/listings\nPreferences: https://kalling.co/#/account\nUnsubscribe: https://kalling.co/#/unsubscribe?token='||(p->>'token'))
$$;
create or replace function public.kalling_intro_change(p_id uuid,p jsonb) returns void language plpgsql security definer set search_path='' as $$declare r kalling_private.introductions;n jsonb;action text=p->>'action';buyer boolean;contact jsonb;b public.kalling_buyers;l public.kalling_listings;snapshot text;version int;begin
 select * into r from kalling_private.introductions where id=p_id for update;
 buyer=r.buyer_id=(kalling_private.my_buyer()).id;if r.id is null then raise exception 'Request not found.';end if;
 if not coalesce(buyer,false) then perform kalling_private.need_advisor();end if;
 if r.data->>'status' in ('Closed','Withdrawn') then raise exception 'This request is closed.';end if;
 n=r.data;version=(n->>'version')::int;snapshot=md5((n->'payload')::text);
 if action='Prepare preview' then
  perform kalling_private.need_advisor();if n->>'status' in ('Introduction sent','Acknowledged') then raise exception 'This introduction was already sent.';end if;
  select c.contact into contact from kalling_private.lender_contacts c where c.id=(p->>'lenderId')::uuid and (c.contact->>'active')::boolean;if contact is null then raise exception 'Choose an actual configured lender contact.';end if;
  perform kalling_private.intro_text(coalesce(p->>'summary','')||E'\n'||coalesce(n->>'purpose',''),r.listing_id);select * into b from public.kalling_buyers where id=r.buyer_id;select * into l from public.kalling_listings where id=r.listing_id;
  version=version+1;n=(n-'consent'-'approval')||jsonb_build_object('version',version,'summary',left(p->>'summary',1200),'status','Awaiting buyer consent','nextStep','Buyer reviews the named recipient and exact introduction.','payload',jsonb_build_object('recipient',contact,'buyer',jsonb_build_object('name',b.name,'email',b.email,'phone',case when n->>'contactMethod'='Phone' then b.phone else '' end),'purpose',n->>'purpose','summary',left(p->>'summary',1200),'contactMethod',n->>'contactMethod','listing',case when l.id is not null then jsonb_build_object('number',l.number,'headline',l.headline,'region',l.region,'url','https://kalling.co/#/listings/'||l.number) end));
  insert into kalling_private.introduction_versions values(r.id,version,n->'payload',now());
 elsif action='Consent' then
  if not coalesce(buyer,false) or n->>'status'<>'Awaiting buyer consent' or n->'payload' is null or p->>'snapshot' is distinct from snapshot or not kalling_private.intro_current(r) then raise exception 'Review the current named recipient and exact summary before consenting.';end if;
  n=n||jsonb_build_object('consent',jsonb_build_object('version',version,'snapshot',snapshot,'at',now()),'status','Ready for approval','nextStep','Advisor must approve the exact consented introduction. Email delivery is not configured.');
 elsif action='Revoke consent' then
  if not coalesce(buyer,false) or n->>'status' in ('Introduction sent','Acknowledged') then raise exception 'Consent cannot undo an introduction already sent.';end if;
  n=(n-'consent'-'approval')||jsonb_build_object('status','Awaiting buyer consent','nextStep','Consent revoked. No external delivery is permitted.');
 elsif action in ('Approve','Simulate') then
  perform kalling_private.need_advisor();if n->>'status'<>'Ready for approval' or n->'consent'->>'snapshot' is distinct from snapshot or not kalling_private.intro_current(r) then raise exception 'Current buyer consent and exact preview are required.';end if;
  if action='Approve' then
   if p->>'snapshot' is distinct from snapshot then raise exception 'The exact preview changed.';end if;
   n=n||jsonb_build_object('approval',jsonb_build_object('version',version,'snapshot',snapshot,'by',auth.uid(),'at',now()),'nextStep','Approved preview. Email delivery is not configured.');
  else
   if n->'approval'->>'snapshot' is distinct from snapshot then raise exception 'Advisor approval is required.';end if;
   n=n||jsonb_build_object('simulatedAt',now(),'nextStep','Simulated introduction only. No email was sent and no lender response is implied.');
  end if;
 elsif action='Withdraw' then
  if n->>'status' in ('Introduction sent','Acknowledged') then raise exception 'This introduction was already sent.';end if;
  n=(n-'consent'-'approval')||jsonb_build_object('status','Withdrawn','nextStep','Withdrawn. No delivery is permitted.');
 elsif action='Close' then perform kalling_private.need_advisor();n=n||jsonb_build_object('status','Closed','nextStep','Closed by the advisor.');
 elsif action='Acknowledged' then
  perform kalling_private.need_advisor();if n->>'status'<>'Introduction sent' or length(trim(coalesce(p->>'response','')))<10 then raise exception 'Record an actual lender response after a real introduction.';end if;
  n=n||jsonb_build_object('status','Acknowledged','nextStep',left(p->>'response',500));
 elsif action='Advisor reviewing' then perform kalling_private.need_advisor();if n->>'status'<>'Submitted' then raise exception 'Already in progress.';end if;n=n||jsonb_build_object('status','Advisor reviewing','nextStep','Advisor reviews the request and selects a configured lender.');
 else raise exception 'Choose a valid request action.';end if;
 n=n||jsonb_build_object('updatedAt',now(),'events',coalesce(n->'events','[]')||jsonb_build_array(jsonb_build_object('action',action,'at',now(),'by',kalling_private.actor_name(),'version',version)));
 update kalling_private.introductions set data=n,lease=null,lease_until=null where id=r.id;
 insert into public.kalling_audit(firm_id,actor_id,event,detail) values(kalling_private.house(),auth.uid(),'marketplace.introduction',jsonb_build_object('id',r.id,'version',version,'action',action));
end $$;
