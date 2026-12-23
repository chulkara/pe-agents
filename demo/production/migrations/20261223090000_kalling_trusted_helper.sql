-- The trusted-helper seat ("Invite someone you trust"). The owner now names what a helper may do:
-- upload documents (as before), and draft replies to document questions. A drafted reply waits for
-- the owner; using it saves the words as the owner's own unsent reply on the request, which the
-- owner can still edit, and only the owner sends. Approving, signing and accepting an offer never
-- delegate. The brokerage cannot read a draft: drafts live in kalling_private with no grants.
begin;

alter table kalling_private.helper_people
 add column can_upload boolean not null default true,
 add column can_draft boolean not null default false;

create table kalling_private.helper_drafts(
 id uuid primary key default gen_random_uuid(),
 helper_id uuid not null references kalling_private.helper_people(id),
 portal_id uuid not null references public.kalling_portals(id),
 request_id uuid not null references public.kalling_portal_requests(id),
 text text not null check(length(text) between 5 and 2000),
 status text not null default 'Waiting for owner' check(status in ('Waiting for owner','Used','Declined','Withdrawn')),
 created_at timestamptz not null default now(), decided_at timestamptz,
 owner_note text not null default '' check(length(owner_note)<=600)
);
alter table kalling_private.helper_drafts enable row level security;
comment on table kalling_private.helper_drafts is 'Replies a trusted helper drafts. Not the owner''s reply, and unreadable by the brokerage, until the owner uses them.';

-- The add function gains the owner's choices, so the old signature goes.
drop function public.kalling_helper_add(uuid,text,text,integer);
create function public.kalling_helper_add(p_portal uuid,p_name text,p_email text,p_days integer default 90,p_can_upload boolean default true,p_can_draft boolean default false) returns text language plpgsql security definer set search_path='' as $$
 declare p public.kalling_portals;e text=lower(trim(coalesce(p_email,'')));tok text=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');v_id uuid;begin
 p=kalling_private.helper_need_owner(p_portal);
 if length(trim(coalesce(p_name,''))) not between 2 and 120 then raise exception 'Enter their name.' using errcode='22023';end if;
 if e!~'^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then raise exception 'Enter their email address.' using errcode='22023';end if;
 if e=lower(p.owner_email) then raise exception 'Use their own email address, not yours.' using errcode='22023';end if;
 if p_days is null or p_days not between 1 and 365 then raise exception 'Choose access of up to a year.' using errcode='22023';end if;
 if exists(select 1 from kalling_private.helper_people where portal_id=p_portal and email=e and status<>'Removed') then raise exception 'This person is already on your list.' using errcode='23505';end if;
 if (select count(*) from kalling_private.helper_people where portal_id=p_portal and status<>'Removed')>=4 then raise exception 'You can add up to 4 people.' using errcode='22023';end if;
 insert into kalling_private.helper_people(portal_id,name,email,created_by,expires_at,can_upload,can_draft)
  values(p_portal,trim(p_name),e,auth.uid(),now()+make_interval(days=>p_days),coalesce(p_can_upload,true),coalesce(p_can_draft,false)) returning helper_people.id into v_id;
 insert into kalling_private.helper_invites values(encode(sha256(convert_to(tok,'UTF8')),'hex'),v_id,null);
 return tok;end $$;

-- The owner changes what this person may do. Turning something off leaves past work as it is.
create function public.kalling_helper_access(p_helper uuid,p_can_upload boolean,p_can_draft boolean) returns void language plpgsql security definer set search_path='' as $$
 declare h kalling_private.helper_people;begin
 select * into h from kalling_private.helper_people where id=p_helper and status<>'Removed';if h.id is null then raise exception 'This person is not on your list.' using errcode='42501';end if;
 perform kalling_private.helper_need_owner(h.portal_id);
 update kalling_private.helper_people set can_upload=coalesce(p_can_upload,true),can_draft=coalesce(p_can_draft,false) where id=p_helper;end $$;

create or replace function public.kalling_helper_remove(p_helper uuid) returns void language plpgsql security definer set search_path='' as $$
 declare h kalling_private.helper_people;begin
 select * into h from kalling_private.helper_people where id=p_helper and status<>'Removed';if h.id is null then raise exception 'This person is not on your list.' using errcode='42501';end if;
 perform kalling_private.helper_need_owner(h.portal_id);
 update kalling_private.helper_people set status='Removed',request_ids='{}' where id=p_helper;
 update kalling_private.helper_uploads set status='Withdrawn',decided_at=now(),owner_note='Removed by the owner.' where helper_id=p_helper and status in ('Reserved','Waiting for owner');
 update kalling_private.helper_drafts set status='Withdrawn',decided_at=now(),owner_note='Removed by the owner.' where helper_id=p_helper and status='Waiting for owner';end $$;

create or replace function public.kalling_helper_owner_list(p_portal uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
 begin perform kalling_private.helper_need_owner(p_portal);
 return (select coalesce(jsonb_agg(jsonb_build_object(
  'helper',jsonb_build_object('id',h.id,'portalId',h.portal_id,'name',h.name,'email',h.email,'status',h.status,'requestIds',to_jsonb(h.request_ids),'canUpload',h.can_upload,'canDraft',h.can_draft,'createdAt',h.created_at,'acceptedAt',h.accepted_at,'expiresAt',h.expires_at),
  'expired',h.expires_at<=now(),
  'can',jsonb_build_object('upload',h.can_upload,'draft',h.can_draft),
  'uploads',(select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'helperId',u.helper_id,'portalId',u.portal_id,'requestId',u.request_id,'name',u.name,'mime',u.mime,'size',u.size,'note',u.note,'status',u.status,'createdAt',u.created_at,'decidedAt',u.decided_at,'ownerNote',u.owner_note,'fileId',u.file_id,'requestTitle',q.title) order by u.created_at desc),'[]')
    from kalling_private.helper_uploads u join public.kalling_portal_requests q on q.id=u.request_id where u.helper_id=h.id and u.status<>'Reserved'),
  'drafts',(select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'helperId',d.helper_id,'portalId',d.portal_id,'requestId',d.request_id,'text',d.text,'status',d.status,'createdAt',d.created_at,'decidedAt',d.decided_at,'ownerNote',d.owner_note,'requestTitle',q.title) order by d.created_at desc),'[]')
    from kalling_private.helper_drafts d join public.kalling_portal_requests q on q.id=d.request_id where d.helper_id=h.id)
 ) order by h.created_at),'[]') from kalling_private.helper_people h where h.portal_id=p_portal and h.status<>'Removed');end $$;

create or replace function public.kalling_helper_home() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'helper',jsonb_build_object('id',h.id,'name',h.name,'expiresAt',h.expires_at),'ownerName',p.owner_name,'businessName',p.business_name,
  'expired',(kalling_private.helper_me(h.id)).id is null,
  'can',jsonb_build_object('upload',h.can_upload,'draft',h.can_draft),
  'requests',case when (kalling_private.helper_me(h.id)).id is null then '[]'::jsonb else (select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'title',q.title,'needed',q.needed,'due',q.due,'complete',q.status in ('Accepted','Not applicable'),
    'uploads',(select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'name',u.name,'status',u.status,'createdAt',u.created_at,'ownerNote',u.owner_note) order by u.created_at),'[]') from kalling_private.helper_uploads u where u.helper_id=h.id and u.request_id=q.id and u.status<>'Reserved'),
    'drafts',(select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'text',d.text,'status',d.status,'createdAt',d.created_at,'ownerNote',d.owner_note) order by d.created_at),'[]') from kalling_private.helper_drafts d where d.helper_id=h.id and d.request_id=q.id)) order by q.created_at),'[]')
   from public.kalling_portal_requests q where q.id=any(h.request_ids) and q.portal_id=h.portal_id) end
 ) order by h.created_at),'[]')
 from kalling_private.helper_people h join public.kalling_portals p on p.id=h.portal_id join auth.users u on u.id=h.user_id
 where h.user_id=auth.uid() and h.status='Active' and u.email_confirmed_at is not null and lower(u.email)=h.email
$$;

-- Uploading now needs the owner's upload permission.
create or replace function public.kalling_helper_reserve(p_helper uuid,p_request uuid,p_name text,p_mime text,p_size bigint,p_sha256 text,p_note text default '') returns jsonb language plpgsql security definer set search_path='' as $$
 declare h kalling_private.helper_people;q public.kalling_portal_requests;v_id uuid=gen_random_uuid();path text;begin
 h=kalling_private.helper_me(p_helper);if h.id is null then raise exception 'Your access has ended. Ask the owner to add you again.' using errcode='42501';end if;
 if not h.can_upload then raise exception 'The owner has not turned on document uploads for you.' using errcode='42501';end if;
 select * into q from public.kalling_portal_requests where id=p_request;
 if q.id is null or not (p_request=any(h.request_ids)) or q.portal_id<>h.portal_id then raise exception 'This request is not assigned to you.' using errcode='42501';end if;
 if q.status in ('Accepted','Not applicable') then raise exception 'This request is already complete.' using errcode='42501';end if;
 if coalesce(p_sha256,'')!~'^[0-9a-f]{64}$' then raise exception 'File fingerprint missing.' using errcode='22023';end if;
 if p_size is null or p_size not between 1 and 10485760 then raise exception 'Each file can be up to 10 MB. Split larger files.' using errcode='22023';end if;
 if p_mime is null or p_name is null or p_mime not in ('application/pdf','image/png','image/jpeg','text/plain','text/csv','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword') or p_name!~*'[.](pdf|png|jpe?g|txt|csv|xlsx?|docx?)$' then raise exception 'Use PDF, image, Word, Excel, CSV or text files.' using errcode='22023';end if;
 if exists(select 1 from kalling_private.helper_uploads where helper_id=h.id and request_id=p_request and sha256=p_sha256 and status='Waiting for owner') then raise exception 'You already sent this file for this request.' using errcode='23505';end if;
 if (select count(*) from kalling_private.helper_uploads where helper_id=h.id and status in ('Reserved','Waiting for owner'))>=50 then raise exception 'The owner has 50 of your files to review. Wait for them to catch up.' using errcode='22023';end if;
 path='helper/'||h.portal_id::text||'/'||v_id::text;
 insert into kalling_private.helper_uploads(id,helper_id,portal_id,request_id,name,mime,size,sha256,note,object_path) values(v_id,h.id,h.portal_id,p_request,left(trim(p_name),200),p_mime,p_size,p_sha256,left(trim(coalesce(p_note,'')),600),path);
 return jsonb_build_object('id',v_id,'path',path);end $$;

-- A drafted reply waits for the owner. Nothing is saved to the request yet.
create function public.kalling_helper_draft(p_helper uuid,p_request uuid,p_text text) returns uuid language plpgsql security definer set search_path='' as $$
 declare h kalling_private.helper_people;q public.kalling_portal_requests;t text=trim(coalesce(p_text,''));v_id uuid;begin
 h=kalling_private.helper_me(p_helper);if h.id is null then raise exception 'Your access has ended. Ask the owner to add you again.' using errcode='42501';end if;
 if not h.can_draft then raise exception 'The owner has not turned on drafting replies for you.' using errcode='42501';end if;
 select * into q from public.kalling_portal_requests where id=p_request;
 if q.id is null or not (p_request=any(h.request_ids)) or q.portal_id<>h.portal_id then raise exception 'This request is not assigned to you.' using errcode='42501';end if;
 if q.status in ('Accepted','Not applicable') then raise exception 'This request is already complete.' using errcode='42501';end if;
 if length(t) not between 5 and 2000 then raise exception 'Write a reply of 5 to 2,000 characters.' using errcode='22023';end if;
 if exists(select 1 from kalling_private.helper_drafts where helper_id=h.id and request_id=p_request and status='Waiting for owner') then raise exception 'You already sent a draft for this request. Withdraw it to send another.' using errcode='23505';end if;
 if (select count(*) from kalling_private.helper_drafts where helper_id=h.id and status='Waiting for owner')>=20 then raise exception 'The owner has 20 of your drafts to review. Wait for them to catch up.' using errcode='22023';end if;
 insert into kalling_private.helper_drafts(helper_id,portal_id,request_id,text) values(h.id,h.portal_id,p_request,t) returning id into v_id;
 return v_id;end $$;

create function public.kalling_helper_draft_withdraw(p_draft uuid) returns void language plpgsql security definer set search_path='' as $$
 declare d kalling_private.helper_drafts;h kalling_private.helper_people;begin
 select * into d from kalling_private.helper_drafts where id=p_draft;select * into h from kalling_private.helper_people where id=d.helper_id;
 if d.id is null or h.user_id is distinct from auth.uid() or d.status<>'Waiting for owner' then raise exception 'You can only withdraw your own drafts that are still waiting.' using errcode='42501';end if;
 update kalling_private.helper_drafts set status='Withdrawn',decided_at=now() where id=p_draft;end $$;

-- Using a draft saves the words as the owner's own unsent reply on the request. The owner can
-- still edit it there, and only the owner sends the request for review.
create function public.kalling_helper_draft_decide(p_draft uuid,p_decision text,p_note text default '') returns void language plpgsql security definer set search_path='' as $$
 declare d kalling_private.helper_drafts;p public.kalling_portals;begin
 select * into d from kalling_private.helper_drafts where id=p_draft for update;
 if d.id is null or d.status<>'Waiting for owner' then raise exception 'This draft is no longer waiting for you.' using errcode='42501';end if;
 p=kalling_private.helper_need_owner(d.portal_id);
 if p_decision='Declined' then update kalling_private.helper_drafts set status='Declined',decided_at=now(),owner_note=left(trim(coalesce(p_note,'')),600) where id=d.id;return;end if;
 if p_decision<>'Used' then raise exception 'Choose use or send back.' using errcode='22023';end if;
 if exists(select 1 from public.kalling_portal_requests where id=d.request_id and status in ('Accepted','Not applicable')) then raise exception 'This request is already complete.' using errcode='42501';end if;
 -- A request already sent for review keeps its sent words: using a draft then would change what
 -- the firm is reading with no new send. Sending back still works.
 if exists(select 1 from public.kalling_portal_requests where id=d.request_id and status='Submitted') then raise exception 'This request was sent for review. Message your contact before changing the reply.' using errcode='42501';end if;
 update public.kalling_portal_requests set seller_note=left(d.text,2000),updated_at=now(),
  status=case when status in ('Open','Needs changes') then 'In progress' else status end where id=d.request_id;
 update kalling_private.helper_drafts set status='Used',decided_at=now(),owner_note=left(trim(coalesce(p_note,'')),600) where id=d.id;
 insert into public.kalling_audit(firm_id,actor_id,event,detail) values(p.firm_id,auth.uid(),'portal.helper_draft_used',jsonb_build_object('portal_id',p.id,'draft_id',d.id,'request_id',d.request_id));end $$;

revoke all on function public.kalling_helper_add(uuid,text,text,integer,boolean,boolean),public.kalling_helper_access(uuid,boolean,boolean),public.kalling_helper_draft(uuid,uuid,text),public.kalling_helper_draft_withdraw(uuid),public.kalling_helper_draft_decide(uuid,text,text) from public,anon;
grant execute on function public.kalling_helper_add(uuid,text,text,integer,boolean,boolean),public.kalling_helper_access(uuid,boolean,boolean),public.kalling_helper_draft(uuid,uuid,text),public.kalling_helper_draft_withdraw(uuid),public.kalling_helper_draft_decide(uuid,text,text) to authenticated;
commit;
