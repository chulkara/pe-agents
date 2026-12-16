-- Reply sorting on the research computer (Dec 16). A new assignment type, "reply": one owner reply and its date,
-- nothing else, sent by a Kalling advisor to the firm's own computer, where a local model proposes what the reply
-- means. Workers before kalling-worker-4 never receive it. Every other assignment type is checked exactly as before.
begin;

alter table public.kalling_agent_jobs drop constraint kalling_agent_jobs_kind_check;
alter table public.kalling_agent_jobs add constraint kalling_agent_jobs_kind_check check(kind in ('research','outreach','recast','teaser','cim','comps','execution','reply'));

create or replace function kalling_private.job_playbook(p_kind text) returns text language sql immutable set search_path='' as $$
 select (array['local-research-v1','local-outreach-v1','local-recast-v1','local-teaser-v1','local-cim-v1','local-comps-v1','local-execution-v1','local-reply-v1'])[array_position(array['research','outreach','recast','teaser','cim','comps','execution','reply'],p_kind)]
$$;
create or replace function kalling_private.worker_supports(p_version text,p_kind text) returns boolean language sql immutable set search_path='' as $$
 select case
  when p_kind='reply' then coalesce(substring(p_version from 'kalling-worker-(\d+)')::int,0)>=4
  when p_kind='execution' then coalesce(substring(p_version from 'kalling-worker-(\d+)')::int,0)>=3
  else p_kind in ('research','outreach') or coalesce(substring(p_version from 'kalling-worker-(\d+)')::int,0)>=2 end
$$;

-- Only the reply and its date may go to the model: no name, business, address or record.
create function kalling_private.reply_job_input() returns trigger language plpgsql security definer set search_path='' as $$
declare p jsonb; d jsonb; t text; key text; v_on date;
begin
 if new.kind<>'reply' then return new; end if;
 begin p=new.packet::jsonb; exception when others then raise exception 'Unsupported reply assignment.' using errcode='22023'; end;
 for key in select jsonb_object_keys(p) loop
  if key not in ('version','playbook','kind','id','scopeId','inputHash','data') then raise exception 'Only the reply and its date may be sent.' using errcode='22023'; end if;
 end loop;
 d=p->'data';
 if jsonb_typeof(d) is distinct from 'object' then raise exception 'Only the reply and its date may be sent.' using errcode='22023'; end if;
 for key in select jsonb_object_keys(d) loop
  if key not in ('text','receivedOn') then raise exception 'Only the reply and its date may be sent.' using errcode='22023'; end if;
 end loop;
 -- Each value must be the right JSON type, so structured data can never pass as the reply's text, and the date must
 -- be a real calendar date (review of #110).
 if jsonb_typeof(d->'text') is distinct from 'string' or jsonb_typeof(d->'receivedOn') is distinct from 'string'
  or jsonb_typeof(p->'version') is distinct from 'number' or jsonb_typeof(p->'inputHash') is distinct from 'string' or jsonb_typeof(p->'id') is distinct from 'string' then
  raise exception 'Unsupported reply assignment.' using errcode='22023';
 end if;
 t=d->>'text';
 begin
  v_on=(d->>'receivedOn')::date;
 exception when others then raise exception 'Unsupported reply assignment.' using errcode='22023';
 end;
 if p->>'version' is distinct from '1' or p->>'kind' is distinct from 'reply' or p->>'scopeId' is distinct from 'sourcing'
  or coalesce(p->>'inputHash','') !~ '^[0-9a-f]{64}$' or coalesce(p->>'id','') !~ ('^reply-'||left(p->>'inputHash',40)||'(-[1-9])?$')
  or t is null or char_length(t) not between 1 and 2000 or t !~ '[^[:space:]]'
  or coalesce(d->>'receivedOn','') !~ '^\d{4}-\d{2}-\d{2}$' or to_char(v_on,'YYYY-MM-DD')<>d->>'receivedOn'
  or new.company_id<>'sourcing' then
  raise exception 'Unsupported reply assignment.' using errcode='22023';
 end if;
 return new;
end $$;
create trigger reply_job_input before insert on public.kalling_agent_jobs for each row execute function kalling_private.reply_job_input();

-- Same as before for every other type. A reply has no workspace company: it is filed under "sourcing", and only a
-- Kalling advisor may send one, to the Kalling firm's own computer.
create or replace function public.kalling_agent_enqueue(p_firm uuid,p_kind text,p_packet text) returns uuid language plpgsql security definer set search_path='' as $$
declare j uuid; d jsonb; a text; c text; lim integer; begin
 perform kalling_private.require_role(p_firm,array['owner','admin','analyst']);
 if kalling_private.job_playbook(p_kind) is null then raise exception 'Unsupported assignment type'; end if;
 lim=kalling_private.job_limit(p_kind);
 if p_packet is null or octet_length(p_packet)>lim then raise exception 'Assignment must be a JSON object under % KB',lim/1000; end if;
 begin d=p_packet::jsonb; exception when others then raise exception 'Assignment must be a JSON object under % KB',lim/1000; end;
 if jsonb_typeof(d)<>'object' then raise exception 'Assignment must be a JSON object under % KB',lim/1000; end if;
 a=d->>'id';
 if d->>'playbook' is distinct from kalling_private.job_playbook(p_kind) then raise exception 'Assignment playbook does not match its type'; end if;
 if p_kind='reply' then
  perform kalling_private.need_advisor();
  if p_firm is distinct from kalling_private.house() then raise exception 'Only a Kalling advisor can do this.' using errcode='42501'; end if;
  c='sourcing';
 else
  c=d#>>'{company,id}';
 end if;
 if coalesce(length(a),0) not between 8 and 120 or coalesce(length(c),0) not between 1 and 100 then raise exception 'Assignment identifiers are missing'; end if;
 perform 1 from public.kalling_firms where id=p_firm for update;
 if p_kind<>'reply' and not exists(select 1 from public.kalling_workspaces w,jsonb_array_elements(w.data->'companies') x where w.firm_id=p_firm and x->>'id'=c) then raise exception 'Company not in this firm'; end if;
 select id into j from public.kalling_agent_jobs where firm_id=p_firm and assignment_id=a;
 if j is not null then return j; end if;
 if (select count(*) from public.kalling_agent_jobs where firm_id=p_firm and status in ('queued','retry','running'))>=10 then raise exception 'Ten assignments are already waiting. Let them finish or cancel one first.'; end if;
 if (select count(*) from public.kalling_agent_jobs where firm_id=p_firm and created_at>now()-interval '1 day')>=40 then raise exception '40 assignments per firm per day pilot limit reached'; end if;
 insert into public.kalling_agent_jobs(firm_id,kind,company_id,assignment_id,packet,requested_by,progress)
  values(p_firm,p_kind,c,a,p_packet,auth.uid(),jsonb_build_object('stage','queued','at',now())) returning id into j;
 insert into public.kalling_audit(firm_id,actor_id,event,detail) values(p_firm,auth.uid(),'agent.queued',jsonb_build_object('job_id',j,'kind',p_kind,'company_id',c));
 return j;
end $$;

-- Reply rows hold an owner's own words. Only Kalling advisors may read them, as with the sourcing list; firm viewers
-- keep reading every other assignment type as before (review of #110).
drop policy agent_jobs_read on public.kalling_agent_jobs;
create policy agent_jobs_read on public.kalling_agent_jobs for select to authenticated using(
 kalling_private.role_for(firm_id) is not null
 and (kind<>'reply' or (firm_id=kalling_private.house() and kalling_private.role_for(firm_id) in ('owner','admin','analyst'))));

-- As in 007, plus one check: a computer resuming its own running assignment must still support that type, so a
-- computer that restarts on an older worker never receives a reply it claimed on a newer one (review of #110).
create or replace function public.kalling_worker_claim(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare w public.kalling_agent_workers; j public.kalling_agent_jobs; begin
 w=kalling_private.worker_auth(p_token);
 update public.kalling_agent_jobs pending set status='cancelled',last_error='Requesting member no longer has write access',lease_token=null,lease_until=null,finished_at=now(),updated_at=now()
  where pending.firm_id=w.firm_id and status in ('queued','retry','running') and not exists(select 1 from public.kalling_members m where m.firm_id=pending.firm_id and m.user_id=pending.requested_by and m.active and m.role in ('owner','admin','analyst'));
 update public.kalling_agent_jobs set status='failed',lease_token=null,lease_until=null,finished_at=now(),updated_at=now(),last_error='The research computer stopped responding too many times',
  progress=jsonb_build_object('stage','failed','at',now()) where firm_id=w.firm_id and status='running' and lease_until<now() and attempts>=max_attempts;
 select * into j from public.kalling_agent_jobs where firm_id=w.firm_id and worker_id=w.id and status='running' and lease_until>=now()
  and kalling_private.worker_supports(w.version,kind) order by started_at limit 1 for update;
 if j.id is not null then
  update public.kalling_agent_jobs set lease_until=now()+interval '3 minutes',updated_at=now() where id=j.id returning * into j;
 else
  select * into j from public.kalling_agent_jobs where firm_id=w.firm_id and ((status in ('queued','retry') and available_at<=now()) or (status='running' and lease_until<now())) and attempts<max_attempts
   and kalling_private.worker_supports(w.version,kind) order by created_at for update skip locked limit 1;
  if j.id is null then return null; end if;
  update public.kalling_agent_jobs set status='running',attempts=attempts+1,worker_id=w.id,lease_token=gen_random_uuid(),lease_until=now()+interval '3 minutes',
   started_at=coalesce(started_at,now()),updated_at=now(),progress=jsonb_build_object('stage','starting','at',now(),'worker',w.name) where id=j.id returning * into j;
  insert into public.kalling_audit(firm_id,event,detail) values(j.firm_id,'agent.claimed',jsonb_build_object('job_id',j.id,'worker_id',w.id,'attempt',j.attempts));
 end if;
 update public.kalling_agent_workers set state='busy' where id=w.id;
 delete from public.kalling_agent_jobs where firm_id=w.firm_id and status in ('succeeded','failed','cancelled') and updated_at<now()-interval '30 days';
 return jsonb_build_object('id',j.id,'kind',j.kind,'packet',j.packet,'lease_token',j.lease_token,'attempts',j.attempts,'max_attempts',j.max_attempts);
end $$;

revoke all on function kalling_private.reply_job_input() from public,anon,authenticated;
revoke all on function public.kalling_agent_enqueue(uuid,text,text) from public,anon;
grant execute on function public.kalling_agent_enqueue(uuid,text,text) to authenticated;

commit;
