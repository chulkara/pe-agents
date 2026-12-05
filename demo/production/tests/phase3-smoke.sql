-- Run as postgres after migrations 003 to 011 and the data-room revocation migration.
-- Uses fictional, confirmed identities only inside a subtransaction. No Auth emails or model calls.
-- All fixtures, invitations, signatures, tickets, jobs and the test house setting are rolled back.
-- Refuses to run once a real house firm is configured.
do $audit$
<<phase3>>
declare
 advisor uuid=gen_random_uuid(); seller uuid=gen_random_uuid(); buyer uuid=gen_random_uuid(); outsider uuid=gen_random_uuid();
 suffix text=replace(gen_random_uuid()::text,'-',''); advisor_mail text; seller_mail text; buyer_mail text;
 firm uuid; portal uuid; request uuid; letter uuid; file_id uuid; listing uuid; buyer_id uuid; access_id uuid; item uuid; review_id uuid; secs jsonb; job_id uuid;
 invite text; code text; path text; old_path text; revised uuid; f jsonb; paired jsonb; claimed jsonb; opened jsonb; n integer; body text; nda_hash text;
begin
 if exists(select 1 from kalling_private.brokerage_settings) then raise exception 'Run this isolated smoke test before configuring the production house firm.'; end if;
 advisor_mail='advisor-'||suffix||'@kalling.invalid'; seller_mail='seller-'||suffix||'@kalling.invalid'; buyer_mail='buyer-'||suffix||'@kalling.invalid';
 begin
  insert into auth.users(id,email,email_confirmed_at) values(advisor,advisor_mail,now()),(seller,seller_mail,now()),(buyer,buyer_mail,now()),(outsider,'outsider-'||suffix||'@kalling.invalid',now());
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub',advisor::text,true);
  firm=public.kalling_create_firm('Fictional Kalling validation',jsonb_build_object('firm',jsonb_build_object('name','Fictional Kalling validation'),'companies',jsonb_build_array(jsonb_build_object('id','phase3-smoke','name','Fictional HVAC company')),'deals','[]'::jsonb,'events','[]'::jsonb));
  -- Initial broker provisioning is administrative, never first-claim by a client.
  execute 'reset role';
  insert into kalling_private.brokerage_settings(firm_id,pilot_buyers) values(firm,array[buyer]);
  execute 'set local role authenticated';
  portal=public.kalling_portal_create(firm,'phase3-smoke','Fictional HVAC company','Fictional Seller',seller_mail,jsonb_build_object('name','Fictional Advisor','email',advisor_mail),'Fictional validation only.');
  perform public.kalling_portal_set_gate(portal,true);
  request=public.kalling_portal_save_request(portal,jsonb_build_object('title','Profit and loss statement, 2025','needed','A fictional annual statement for testing.','why','Validate the earnings review workflow.','sharing','Only advisors until owner approval.','contact',jsonb_build_object('name','Fictional Advisor','email',advisor_mail)));
  invite=public.kalling_portal_invite(portal);
  body=repeat('FICTIONAL VALIDATION ONLY. No real engagement or fee agreement. ',6);
  letter=public.kalling_letter_save(portal,jsonb_build_object('templateVersion','smoke-test-v1','input',jsonb_build_object('ownerName','Fictional Seller','advisorName','Fictional Advisor'),'text',body));
  perform public.kalling_letter_ready(letter);
  perform set_config('request.jwt.claim.sub',seller::text,true);
  perform public.kalling_portal_accept(invite);
  select count(*) into n from public.kalling_portal_requests where id=request;
  if n<>0 then raise exception 'Unsigned engagement exposed document requests.'; end if;
  begin
   perform public.kalling_portal_reserve_file(request,'fictional-before-signing.pdf','application/pdf',10,repeat('e',64));
   raise exception using errcode='PZ020',message='Unsigned seller bypassed the upload gate using a known request ID.';
  exception when insufficient_privilege then null; end;
  perform public.kalling_letter_sign(letter,'Fictional Seller',true);
  perform set_config('request.jwt.claim.sub',advisor::text,true);
  perform public.kalling_letter_countersign(letter,'Fictional Advisor',true);
  perform set_config('request.jwt.claim.sub',seller::text,true);
  select count(*) into n from public.kalling_portal_requests where id=request;
  if n<>1 then raise exception 'Countersigning did not open requests.'; end if;
  select count(*) into n from public.kalling_workspaces where firm_id=firm;
  if n<>0 then raise exception 'Seller can read advisor workspace.'; end if;
  f=public.kalling_portal_reserve_file(request,'fictional-2025.pdf','application/pdf',10,repeat('a',64));
  file_id=(f#>>'{file,id}')::uuid; path=f#>>'{file,object_path}';
  insert into storage.objects(bucket_id,name,metadata) values('kalling-portal',path,'{"size":10,"mimetype":"application/pdf"}');
  perform public.kalling_portal_finish_file(file_id);
  perform set_config('storage.operation','object.get_authenticated_info',true);
  select count(*) into n from storage.objects where bucket_id='kalling-portal' and name=path;
  if n<>1 then raise exception 'Signed seller cannot read authenticated file metadata.'; end if;
  perform set_config('storage.operation','object.sign',true);
  select count(*) into n from storage.objects where bucket_id='kalling-portal' and name=path;
  if n<>0 then raise exception 'Seller can mint a reusable original-file URL.'; end if;
  perform public.kalling_portal_submit(request);
  perform set_config('request.jwt.claim.sub',advisor::text,true);
  perform public.kalling_portal_review(request,'Accepted','Fictional source reviewed.');
  perform public.kalling_portal_save_text(file_id,jsonb_build_object('status','ok','pages',jsonb_build_array(jsonb_build_object('page',1,'text','2025 Revenue $2,000,000. Net profit $100,000.')),'textHash',repeat('b',64),'extractor','fictional-test'));
  review_id=public.kalling_portal_publish_review(portal,'{"kind":"cim","version":1,"title":"Fictional memorandum","sections":[{"id":"overview","title":"Overview","text":"Fictional test only."}]}'::jsonb);
  perform set_config('request.jwt.claim.sub',seller::text,true);
  perform public.kalling_portal_decide_review(review_id,'Approved','[]'::jsonb);
  select count(*) into n from public.kalling_portal_file_text t where t.file_id=phase3.file_id;
  if n<>0 then raise exception 'Seller can read private extracted source text.'; end if;
  perform set_config('request.jwt.claim.sub',advisor::text,true);
  listing=public.kalling_listing_save(jsonb_build_object('companyId','phase3-smoke','headline','Fictional residential HVAC service company','region','Central Jersey','summary',repeat('Fictional sample for isolated database validation. ',4),'askingPrice',1500000,'revenue',2000000,'sde',300000,'highlights',jsonb_build_array('Service agreements','Residential work','Experienced technicians'),'confidential',jsonb_build_object('businessName','Confidential Test HVAC','city','Edison')));
  -- The owner has joined, so the listing waits for their approval of the exact public text (migration 20261205110000).
  begin
   perform public.kalling_listing_set_status(listing,'Live');
   raise exception using errcode='PZ021',message='A listing went live before the owner approved its public text.';
  exception when raise_exception then null; end;
  select jsonb_build_array(jsonb_build_object('key','headline','title','Headline','text',l.headline),jsonb_build_object('key','summary','title','Summary','text',l.summary),jsonb_build_object('key','reason','title','Reason for sale','text',l.reason),
   jsonb_build_object('key','highlights','title','Highlights','text',array_to_string(coalesce(l.highlights,'{}'),E'\n')),jsonb_build_object('key','growth','title','Room to grow','text',array_to_string(coalesce(l.growth,'{}'),E'\n')),
   jsonb_build_object('key','figures','title','Figures buyers see','text','Fictional figures.','values',jsonb_build_object('askingPrice',l.asking_price,'revenue',l.revenue,'sde',l.sde)))
   into secs from public.kalling_listings l where l.id=listing;
  review_id=public.kalling_portal_publish_review(portal,jsonb_build_object('kind','teaser','version',1,'title','Your public listing','sections',secs));
  perform set_config('request.jwt.claim.sub',seller::text,true);
  perform public.kalling_portal_decide_review(review_id,'Approved','[]'::jsonb);
  perform set_config('request.jwt.claim.sub',advisor::text,true);
  perform public.kalling_listing_set_status(listing,'Live');
  item=public.kalling_dataroom_save_item(jsonb_build_object('listingId',listing,'portalId',portal,'fileId',file_id,'displayName','Fictional annual statement','folder','Financials','tier','After NDA','allowDownload',false));
  perform public.kalling_dataroom_set_status(listing,'Proposed');
  perform set_config('request.jwt.claim.sub',seller::text,true);
  perform public.kalling_dataroom_owner_decide(array[item],'Approved','');
  perform set_config('request.jwt.claim.sub',advisor::text,true);
  perform public.kalling_dataroom_set_status(listing,'Published');
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  buyer_id=public.kalling_buyer_save_profile('{"name":"Fictional Buyer","type":"Owner-operator","funds":"$500K to $1M","experience":"Fictional buyer with mechanical services experience for testing.","regions":["Central Jersey"],"maxPrice":2000000}'::jsonb);
  execute 'reset role';
  select encode(sha256(convert_to(kalling_private.nda_text(l),'UTF8')),'hex') into nda_hash from public.kalling_listings l where id=listing;
  execute 'set local role authenticated';
  perform public.kalling_buyer_request_access(listing,'Fictional Buyer',true,'Fictional validation only.',nda_hash);
  select a.id into access_id from public.kalling_access a where a.buyer_id=phase3.buyer_id and a.listing_id=listing;
  perform set_config('storage.operation','object.get_authenticated',true);
  select count(*) into n from storage.objects where bucket_id='kalling-portal' and name=path;
  if n<>0 then raise exception 'Buyer read file before approval and logged open.'; end if;
  perform set_config('request.jwt.claim.sub',advisor::text,true);
  perform public.kalling_access_decide(access_id,'Approved','Fictional buyer reviewed.');
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  opened=public.kalling_dataroom_open(item);
  if opened->>'ticket' is null then raise exception 'Approved buyer could not obtain logged ticket.'; end if;
  select count(*) into n from storage.objects where bucket_id='kalling-portal' and name=path;
  if n<>1 then raise exception 'Approved, logged buyer cannot fetch document.'; end if;
  -- Replacing the exact file invalidates owner approval and the old buyer ticket.
  old_path=path;
  perform set_config('request.jwt.claim.sub',advisor::text,true);
  f=public.kalling_portal_reserve_file(request,'fictional-revised-2025.pdf','application/pdf',10,repeat('d',64));
  revised=(f#>>'{file,id}')::uuid;path=f#>>'{file,object_path}';
  insert into storage.objects(bucket_id,name,metadata) values('kalling-portal',path,'{"size":10,"mimetype":"application/pdf"}');
  perform public.kalling_portal_finish_file(revised);
  perform public.kalling_dataroom_save_item(jsonb_build_object('id',item,'listingId',listing,'portalId',portal,'fileId',revised,'displayName','Fictional annual statement','folder','Financials','tier','After NDA','allowDownload',false));
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  select count(*) into n from storage.objects where bucket_id='kalling-portal' and name in (old_path,path);
  if n<>0 then raise exception 'A replacement retained old approval or ticket access.'; end if;
  if public.kalling_dataroom_open(item)->>'error' is null then raise exception 'Buyer opened a replacement before owner reapproval.'; end if;
  perform set_config('request.jwt.claim.sub',seller::text,true);
  perform public.kalling_dataroom_owner_decide(array[item],'Approved','Fictional replacement reviewed.');
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  opened=public.kalling_dataroom_open(item);
  if opened->>'ticket' is null then raise exception 'Reapproved replacement did not open.'; end if;
  select count(*) into n from storage.objects where bucket_id='kalling-portal' and name=path;
  if n<>1 then raise exception 'Reapproved replacement file cannot be read.'; end if;
  select count(*) into n from storage.objects where bucket_id='kalling-portal' and name=old_path;
  if n<>0 then raise exception 'Old file remained readable after replacement.'; end if;
  perform set_config('storage.operation','object.sign',true);
  select count(*) into n from storage.objects where bucket_id='kalling-portal' and name=path;
  if n<>0 then raise exception 'Buyer can mint a signed URL.'; end if;
  perform set_config('storage.operation','object.get_authenticated',true);
  perform set_config('request.jwt.claim.sub',advisor::text,true);
  perform public.kalling_buyer_vet(buyer_id,'Restricted','Fictional revocation test.');
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  select count(*) into n from storage.objects where bucket_id='kalling-portal' and name=path;
  if n<>0 then raise exception 'An old ticket retained access after buyer restriction.'; end if;
  if public.kalling_dataroom_open(item)->>'error' is null then raise exception 'Restricted buyer was not refused.'; end if;
  perform set_config('request.jwt.claim.sub',advisor::text,true);
  perform public.kalling_buyer_vet(buyer_id,'Registered','Restore fictional access for owner-revocation test.');
  perform set_config('request.jwt.claim.sub',seller::text,true);
  perform public.kalling_dataroom_owner_decide(array[item],'Removed','Fictional owner revocation test.');
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  select count(*) into n from storage.objects where bucket_id='kalling-portal' and name=path;
  if n<>0 then raise exception 'An old ticket retained access after owner withdrawal.'; end if;
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  select count(*) into n from public.kalling_portals where id=portal;
  if n<>0 then raise exception 'Unrelated account can read seller portal.'; end if;
  select count(*) into n from public.kalling_workspaces where firm_id=firm;
  if n<>0 then raise exception 'Unrelated account can read firm workspace.'; end if;
  select count(*) into n from public.kalling_listing_private where listing_id=listing;
  if n<>0 then raise exception 'Unrelated account can read confidential listing.'; end if;
  perform set_config('request.jwt.claim.sub',advisor::text,true);
  job_id=public.kalling_agent_enqueue(firm,'recast',jsonb_build_object('id','fictional-'||suffix,'playbook','local-recast-v1','company',jsonb_build_object('id','phase3-smoke'))::text);
  code=public.kalling_agent_create_pairing(firm,'Fictional worker validation');
  execute 'set local role anon';
  perform set_config('request.jwt.claim.sub','',true);
  paired=public.kalling_worker_pair(code,'kalling-worker-1');
  if public.kalling_worker_claim(paired->>'token') is not null then raise exception 'Version 1 worker claimed a drafting assignment.'; end if;
  perform public.kalling_worker_heartbeat(paired->>'token','ready','Fictional test.','kalling-worker-2','local-only test stub');
  claimed=public.kalling_worker_claim(paired->>'token');
  if claimed->>'id' is distinct from job_id::text then raise exception 'Version 2 worker did not claim the assignment.'; end if;
  if public.kalling_worker_claim(paired->>'token')->>'lease_token' is distinct from claimed->>'lease_token' then raise exception 'Interrupted worker did not resume the same lease.'; end if;
  if public.kalling_worker_finish(paired->>'token',job_id,(claimed->>'lease_token')::uuid,jsonb_build_object('id','fictional-'||suffix,'executionPolicy','local-only-required-v2','testFixture',true)::text) is distinct from 'ok' then raise exception 'Worker result was not recorded.'; end if;
  execute 'reset role';
  select count(*) into n from public.kalling_agent_jobs where id=job_id and status='succeeded';
  if n<>1 then raise exception 'Worker assignment failed to complete.'; end if;
  -- This sentinel rolls back the entire fixture subtransaction. Any other error aborts the audit.
  raise exception using errcode='PZ001',message='Fictional smoke test passed; roll back fixtures.';
 exception when sqlstate 'PZ001' then null;
 end;
end $audit$;
select jsonb_build_object('status','passed','fixtures_retained',false,'checks',jsonb_build_array('seller engagement gate','unsigned known-ID upload denial','file reservation and RLS upload','signed seller authenticated metadata read','seller signed URL denial','document acceptance and private source text','owner memorandum approval','owner approves public listing text','anonymous listing','NDA approval','logged authenticated download','replacement file reapproval and old-ticket refusal','signed URL denial','buyer and owner revocation','unrelated account isolation','worker version gate','interrupted lease recovery','local-only result contract')) as phase3_validation;
