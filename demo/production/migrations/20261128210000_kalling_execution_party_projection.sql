-- Kalling: the hosted transaction view matches the local one for sellers and buyers (Codex review of #39).
-- 1. Parties see loiRecorded, so a recorded signed letter of intent reads as signed before its PDF is shared.
--    It is true only while the latest recorded letter's document is the current version: a replacement
--    document waiting to be recorded does not read as signed.
-- 2. Without both identity permissions, parties see no requester names on diligence requests and no names
--    on a shared letter of intent (entities and signatories). A specialist also needs their own identity permission.
-- Replaces kalling_private.execution_projection only; no table, grant or data changes.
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
 return jsonb_build_object('transaction',d,'files',files,'role',r,'canClose',r='advisor' and kalling_private.role_for(t.firm_id) in ('owner','admin'));end $$;
