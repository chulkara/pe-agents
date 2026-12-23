-- The advisor-hours clock, per deal. Hours removed is how the agents are judged, so each
-- transaction carries a log of the minutes Kalling people spent on it. Internal to the firm:
-- advisors log, advisors and firm viewers read, and no buyer, seller or outsider can touch it.
-- Totals are computed here in SQL, never by a model, and mirror lib/advisorHours.ts exactly.
-- agentDrafts counts only succeeded jobs: a queued, running, failed or cancelled assignment
-- is not a draft the agents prepared.
begin;

create table kalling_private.advisor_hours(
 id uuid primary key default gen_random_uuid(),
 transaction_id uuid not null references kalling_private.execution_transactions(id),
 advisor_id uuid not null,
 advisor_name text not null,
 minutes integer not null check(minutes between 1 and 720),
 what text not null check(length(what) between 3 and 120),
 at timestamptz not null default now()
);
create index advisor_hours_transaction on kalling_private.advisor_hours(transaction_id,at desc);
alter table kalling_private.advisor_hours enable row level security; -- no policies: RPC-only access

create function public.kalling_execution_hours(p_transaction uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r text;begin
 r=kalling_private.execution_role(p_transaction);
 if r not in ('advisor','viewer') or r is null then raise exception 'The hours clock is internal to the brokerage.' using errcode='42501';end if;
 return jsonb_build_object(
  'totalMinutes',coalesce((select sum(minutes) from kalling_private.advisor_hours where transaction_id=p_transaction),0),
  'weekMinutes',coalesce((select sum(minutes) from kalling_private.advisor_hours where transaction_id=p_transaction and at<=now() and now()-at<interval '7 days'),0),
  'entries',coalesce((select jsonb_agg(jsonb_build_object('id',id,'transactionId',transaction_id,'advisorId',advisor_id,'advisorName',advisor_name,'minutes',minutes,'what',what,'at',at) order by at desc) from kalling_private.advisor_hours where transaction_id=p_transaction),'[]'),
  'agentDrafts',(select count(*) from public.kalling_agent_jobs where kind='execution' and status='succeeded' and packet::jsonb#>>'{data,transactionId}'=p_transaction::text)
 );
end $$;

create function public.kalling_execution_hours_log(p_transaction uuid,p_minutes integer,p_what text) returns void language plpgsql security definer set search_path='' as $$
declare t kalling_private.execution_transactions;w text;begin
 select * into t from kalling_private.execution_transactions where id=p_transaction for update;
 if kalling_private.execution_role(t.id) is distinct from 'advisor' then raise exception 'Only a brokerage advisor logs hours.' using errcode='42501';end if;
 if p_minutes is null or p_minutes<1 or p_minutes>720 then raise exception 'Log whole minutes, from 1 to 720 per entry.';end if;
 w=trim(p_what);
 if w is null or length(w)<3 or length(w)>120 then raise exception 'Say in a few words what the time went to (3 to 120 characters).';end if;
 insert into kalling_private.advisor_hours(transaction_id,advisor_id,advisor_name,minutes,what)
 values(t.id,auth.uid(),coalesce(kalling_private.actor_name(),'Advisor'),p_minutes,w);
end $$;

revoke all on function public.kalling_execution_hours(uuid),public.kalling_execution_hours_log(uuid,integer,text) from public,anon;
grant execute on function public.kalling_execution_hours(uuid),public.kalling_execution_hours_log(uuid,integer,text) to authenticated;

commit;
