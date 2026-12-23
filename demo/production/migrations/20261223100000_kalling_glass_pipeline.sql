-- The glass pipeline (leapfrog plan, Dec 22): the seller and the buyer see the same live tracker,
-- computed from the one transaction record - what stage, how many days in, what is blocking now,
-- and who owes what. Counts and days are identical for every party because they are computed here,
-- on the full record, before the party projection filters what each may read: a record not shared
-- with a party is counted but named only as being with the advisor. Mirrors demo/lib/glassPipeline.ts.
begin;

create function kalling_private.execution_glass(t kalling_private.execution_transactions, r text) returns jsonb language plpgsql stable security definer set search_path='' as $$
 declare d jsonb=t.data;today date=(now() at time zone 'America/New_York')::date;loi_done boolean;step integer;stopped boolean;stage text;
  open_items jsonb;open_conditions jsonb;blocking jsonb;hidden integer;owes jsonb;days integer;closed_on text;close_checks integer;
 begin
 select coalesce(jsonb_agg(i),'[]') into open_items from jsonb_array_elements(d->'items') i where not kalling_private.execution_item_ok(t,i);
 select coalesce(jsonb_agg(c),'[]') into open_conditions from jsonb_array_elements(d->'conditions') c where (c->>'required')::boolean and not kalling_private.execution_condition_ok(t,c);
 loi_done=coalesce(jsonb_typeof(d->'lois'->-1->'review')='object',false);
 -- Ready to close only when the standing closing checks - the same ones that gate preparing the
 -- close - are all satisfied. The same number for every party; the check names stay with the advisor.
 close_checks=case when d->>'state' in ('Closed','Abandoned') then 0 else coalesce(array_length(kalling_private.execution_blockers(t),1),0) end;
 step=case when not loi_done then 1 when jsonb_array_length(open_items)>0 then 2 when close_checks>0 then 3 else 4 end;
 if d->>'state'='Closed' then step=5;end if;
 stopped=d->>'state'='Abandoned';
 stage=case when stopped then 'Stopped' else (array['The letter of intent is being signed','Working through diligence questions','Clearing the closing conditions','Ready to close','Closed'])[step] end;
 if d->>'state'='Closed' then closed_on=d->'closes'->-1->>'date';end if;
 days=greatest(0,coalesce(closed_on::date,today)-((d->>'createdAt')::timestamptz at time zone 'UTC')::date);
 -- What is blocking now: unanswered blocking questions and uncleared required conditions.
 -- A record is named only to its audience and the brokerage; everyone still gets the same count.
 with b as (
  select i->>'title' as title,i->'due' as due,'question' as kind,i->'audience' as audience from jsonb_array_elements(open_items) i where (i->>'blocking')::boolean
  union all
  select c->>'title',c->'due','condition',c->'audience' from jsonb_array_elements(open_conditions) c
 ), shaped as (
  select title,kind,audience ? r as mine,r in ('advisor','viewer') or audience ? r as is_named,
   case coalesce(due->>'kind','') when 'Date' then (due->>'date')::date when 'Relative' then nullif(due->>'confirmedDate','')::date when 'Time' then ((due->>'instant')::timestamptz at time zone 'America/New_York')::date else null end as due_date,
   case when due->>'kind'='Time' then (due->>'instant')::timestamptz else null end as due_instant
  from b)
 select coalesce(jsonb_agg(jsonb_build_object('title',title,'kind',kind,'mine',mine,
   'due',case when due_date is null then 'date to confirm' else 'by '||to_char(due_date,'Mon FMDD, YYYY') end,
   'overdue',case when due_instant is not null then due_instant<now() else due_date is not null and due_date<today end) order by title) filter (where is_named),'[]'),count(*) filter (where not is_named)
  into blocking,hidden from shaped;
 select coalesce((select jsonb_agg(jsonb_build_object('who',who,'count',n) order by n desc,who) from (
  select case when r in ('advisor','viewer') or o->'audience' ? r then coalesce(nullif(trim(o->>'owner'),''),'Unassigned') else 'With your advisor' end as who,count(*)::integer as n
  from (select * from jsonb_array_elements(open_items) union all select * from jsonb_array_elements(open_conditions)) z(o) group by 1) g),'[]') into owes;
 return jsonb_build_object('stage',stage,'step',step,'steps',5,'stopped',stopped,
  'startedOn',left(d->>'createdAt',10),'daysIn',days,'blocking',blocking,'blockingHidden',coalesce(hidden,0),'owes',owes,'closeChecks',close_checks)
  ||case when closed_on is null then '{}'::jsonb else jsonb_build_object('closedOn',closed_on) end;
 end $$;

-- The projection gains the glass tracker; everything else is unchanged from 20261128210000.
create or replace function kalling_private.execution_projection(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
 declare t kalling_private.execution_transactions;r text;d jsonb;items jsonb;files jsonb;named boolean;begin
 select * into t from kalling_private.execution_transactions where id=p_id;r=kalling_private.execution_role(p_id);if r is null then raise exception 'Transaction access denied' using errcode='42501';end if;d=t.data;
 select coalesce(jsonb_agg(i||jsonb_build_object('current',kalling_private.execution_item_ok(t,i))),'[]') into items from jsonb_array_elements(d->'items') i;d=jsonb_set(d,'{items}',items);
 select coalesce(jsonb_agg(c||jsonb_build_object('current',kalling_private.execution_condition_ok(t,c))),'[]') into items from jsonb_array_elements(d->'conditions') c;d=jsonb_set(d,'{conditions}',items);
 if r in ('advisor','viewer') then
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'email',p.email,'name',p.name,'role',p.role,'purpose',p.purpose,'coordinator',p.coordinator,'status',p.status,'expiresAt',p.expires_at,'acceptedAt',p.accepted_at,'identityAllowed',p.identity_allowed)),'[]') into items from kalling_private.execution_participants p where transaction_id=t.id;d=d||jsonb_build_object('participants',items);
 else
 -- Names need both parties' permission, and a specialist also needs their own identity permission.
 named=jsonb_typeof(t.data#>'{identity,seller}')='object' and jsonb_typeof(t.data#>'{identity,buyer}')='object' and (r in ('buyer','seller') or exists(select 1 from kalling_private.execution_participants p where p.id::text=r and p.transaction_id=t.id and p.identity_allowed));
 d=d-'buyerId'-'firmId'-'companyId'-'originalEstimate'-'stopReason'||jsonb_build_object('buyerId','','firmId','','companyId','','originalEstimate',null,'identity','{}'::jsonb,'participants','[]'::jsonb,'history','[]'::jsonb,'comparables','[]'::jsonb,
  -- A party can always tell a signed letter of intent has been recorded, even before its PDF is shared with them.
  'loiRecorded',r in ('buyer','seller') and t.data->>'state'<>'Abandoned' and jsonb_array_length(coalesce(t.data->'lois','[]'::jsonb))>0 and kalling_private.execution_current((t.data->'lois'->-1->>'fileId')::uuid));
 -- Without both identity permissions, a shared letter shows no names: the same rule as the local projection.
 select coalesce(jsonb_agg(case when named then l else l||jsonb_build_object('sellerEntity','Seller','buyerEntity',coalesce(t.data->>'buyerLabel','Buyer'),'signatories','[]'::jsonb) end),'[]') into items from jsonb_array_elements(t.data->'lois') l where kalling_private.execution_file_allowed((l->>'fileId')::uuid);d=jsonb_set(d,'{lois}',items);
 select coalesce(jsonb_agg(o),'[]') into items from jsonb_array_elements(t.data->'obligations') o where kalling_private.execution_file_allowed((o#>>'{source,fileId}')::uuid);d=jsonb_set(d,'{obligations}',items);
 -- Who asked a question is a name: it stays blank for the parties until both identity permissions are recorded.
 select coalesce(jsonb_agg((i-'history'-'requestor')||jsonb_build_object('requestor',case when named then coalesce(i->>'requestor','') else '' end,'history','[]'::jsonb,'sources',(select coalesce(jsonb_agg(s),'[]') from jsonb_array_elements(i->'sources') s where kalling_private.execution_file_allowed((s->>'fileId')::uuid)))),'[]') into items from jsonb_array_elements(d->'items') i where i->'audience' ? r;d=jsonb_set(d,'{items}',items);
 select coalesce(jsonb_agg((i-'history')||jsonb_build_object('history','[]'::jsonb,'sources',(select coalesce(jsonb_agg(s),'[]') from jsonb_array_elements(i->'sources') s where kalling_private.execution_file_allowed((s->>'fileId')::uuid)))),'[]') into items from jsonb_array_elements(d->'conditions') i where i->'audience' ? r;d=jsonb_set(d,'{conditions}',items);
 if r<>'seller' then d=jsonb_set(d,'{cases}','[]');end if;
 if r not in ('buyer','seller') then d=d-'terms'-'offerId'-'offerVersion'-'planningClose';end if;
 select coalesce(jsonb_agg((c-'evidence'-'handover')||jsonb_build_object('evidence',coalesce((select jsonb_agg(s) from jsonb_array_elements(c->'evidence') s where kalling_private.execution_file_allowed((s->>'fileId')::uuid)),'[]'),'handover',jsonb_build_object('guestIds','[]'::jsonb,'buyerFiles','[]'::jsonb,'sellerFiles','[]'::jsonb))),'[]') into items from jsonb_array_elements(t.data->'closes') c;d=jsonb_set(d,'{closes}',case when r in ('buyer','seller') then items else '[]'::jsonb end);
 if d->'closePackage' is not null then d=jsonb_set(d,'{closePackage,note}','"Prepared for a completion review."');end if;
 end if;
 select coalesce(jsonb_agg(f.data||jsonb_build_object('id',f.id,'transactionId',f.transaction_id,'family',f.family,'version',f.version,'status',f.status,'createdAt',f.created_at,'review',f.review,'grants',case when r in ('advisor','viewer') then to_jsonb(f.grants) else '[]'::jsonb end)),'[]') into files from kalling_private.execution_files f where f.transaction_id=t.id and (r in ('advisor','viewer') or kalling_private.execution_file_allowed(f.id));
 return jsonb_build_object('transaction',d,'files',files,'role',r,'canClose',r='advisor' and kalling_private.role_for(t.firm_id) in ('owner','admin'),'glass',kalling_private.execution_glass(t,r));end $$;

revoke all on function kalling_private.execution_glass(kalling_private.execution_transactions,text) from public,anon,authenticated;
commit;
