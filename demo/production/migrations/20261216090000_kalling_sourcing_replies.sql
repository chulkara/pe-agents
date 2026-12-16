-- Replies and follow-ups for sourcing (Dec 16). Adds what an owner said and how it was sorted, a follow-up
-- date, a count of letters mailed, and three steps for follow-up letters: "Follow up later", "Follow-up drafted"
-- and "Follow-up approved". A follow-up has its own draft and approval; a mailed letter is never reopened.
-- Keep the rules in step with demo/lib/sourcing.ts (transitionDecision). Nothing here sends anything.
-- Dates are compared with today's date in UTC, as the app does. Spaces are tidied with the same characters JavaScript
-- treats as white space, so a quote the app accepts the database accepts too.
begin;

alter table public.kalling_sourcing_decisions drop constraint kalling_sourcing_decisions_status_check;
alter table public.kalling_sourcing_decisions add constraint kalling_sourcing_decisions_status_check
 check (status in ('New','Letter drafted','Letter approved','Mailed','Replied','Follow up later','Follow-up drafted','Follow-up approved','Not interested','Do not contact'));

alter table public.kalling_sourcing_decisions
 add column reply_text text check (char_length(reply_text) between 1 and 2000),
 add column reply_channel text check (reply_channel in ('Letter','Email','Phone call','Voicemail')),
 add column reply_on date,
 add column reply_kind text check (reply_kind in ('Interested','Not now','Not interested','Remove me','Question','Wrong person','Unclear')),
 add column reply_evidence text check (char_length(reply_evidence)<=400),
 add column reply_by text check (reply_by in ('rules','person','local model')),
 add column follow_up_on date,
 add column letters integer not null default 0 check (letters between 0 and 50),
 add column last_mailed text check (char_length(last_mailed) between 1 and 4000),
 add constraint kalling_sourcing_reply_complete check (
  (reply_text is null)=(reply_channel is null) and (reply_text is null)=(reply_on is null)
  and (reply_text is null)=(reply_kind is null) and (reply_text is null)=(reply_by is null)),
 add constraint kalling_sourcing_follow_up_dated check (status<>'Follow up later' or follow_up_on is not null);

-- Letters already mailed count as one each. Opt-outs stay untouched: their rows can never change.
-- The letter already mailed is kept as the last mailed letter, so a withdrawn follow-up can always put it back.
update public.kalling_sourcing_decisions set letters=1,last_mailed=letter where mailed_at is not null and status<>'Do not contact';

-- The history keeps the exact letter each time one is mailed, and the reply each time one is recorded.
alter table public.kalling_sourcing_events add column detail jsonb check (detail is null or jsonb_typeof(detail)='object');

create function public.kalling_sourcing_step(p_license text,p_status text,p_letter text,p_note text,p_reply jsonb,p_follow_up date)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_license text;
 v_actor text;
 v_old public.kalling_sourcing_decisions;
 v_new public.kalling_sourcing_decisions;
 v_letter text;
 v_at timestamptz;
 v_allowed text[];
 v_drafting constant text[] := array['Letter drafted','Letter approved','Follow-up drafted','Follow-up approved'];
 v_opt_out constant text := 'If you''d rather not hear from us, tell me and I won''t write again.';
 v_text text; v_channel text; v_on date; v_kind text; v_evidence text; v_by text;
 v_follow date;
begin
 perform kalling_private.need_advisor();
 v_actor=kalling_private.actor_name();
 if coalesce(v_actor,'Unknown')='Unknown' or v_actor !~ '[^[:space:]]' then
  raise exception 'Sign in with a named advisor account.' using errcode='42501';
 end if;
 if p_status is null or p_status not in ('New','Letter drafted','Letter approved','Mailed','Replied','Follow up later','Follow-up drafted','Follow-up approved','Not interested','Do not contact') then
  raise exception 'Choose a sourcing decision.' using errcode='22023';
 end if;
 v_license=upper(btrim(regexp_replace(coalesce(p_license,''),'[[:space:]]+',' ','g')));
 if char_length(v_license) not between 1 and 40 then
  raise exception 'Use a license number between 1 and 40 characters.' using errcode='22023';
 end if;
 if char_length(p_note)>400 then
  raise exception 'Keep the note to 400 characters or fewer.' using errcode='22023';
 end if;
 if char_length(p_letter)>4000 then
  raise exception 'Keep the letter to 4,000 characters or fewer.' using errcode='22023';
 end if;

 -- The reply, checked before anything is written. The quoted words must come from the reply itself.
 if p_reply is not null then
  if jsonb_typeof(p_reply)<>'object' then
   raise exception 'Send the reply as an object.' using errcode='22023';
  end if;
  v_text=btrim(regexp_replace(coalesce(p_reply->>'text',''),'[\t\n\v\f\r    -     　﻿]+',' ','g'),' ');
  v_channel=p_reply->>'channel'; v_kind=p_reply->>'kind'; v_by=p_reply->>'by';
  v_evidence=btrim(regexp_replace(coalesce(p_reply->>'evidence',''),'[\t\n\v\f\r    -     　﻿]+',' ','g'),' ');
  if v_text='' or char_length(p_reply->>'text')>2000 then
   raise exception 'Write down what they said, in 2,000 characters or fewer.' using errcode='22023';
  end if;
  if v_channel is null or v_channel not in ('Letter','Email','Phone call','Voicemail') then
   raise exception 'Choose how they replied.' using errcode='22023';
  end if;
  if v_kind is null or v_kind not in ('Interested','Not now','Not interested','Remove me','Question','Wrong person','Unclear') then
   raise exception 'Choose what kind of reply it is.' using errcode='22023';
  end if;
  if v_by is null or v_by not in ('rules','person','local model') then
   raise exception 'Say who sorted the reply.' using errcode='22023';
  end if;
  begin
   v_on=(p_reply->>'received_on')::date;
  exception when others then
   raise exception 'Use the date the reply arrived, today or earlier.' using errcode='22023';
  end;
  if v_on is null or v_on>(now() at time zone 'utc')::date or (p_reply->>'received_on')!~'^\d{4}-\d{2}-\d{2}$' then
   raise exception 'Use the date the reply arrived, today or earlier.' using errcode='22023';
  end if;
  if char_length(v_evidence)>400 then
   raise exception 'Quote 400 characters or fewer from the reply.' using errcode='22023';
  end if;
  if v_evidence<>'' and strpos(v_text,v_evidence)=0 then
   raise exception 'The quoted words must come from the reply itself.' using errcode='22023';
  end if;
  -- A request to stop is final; a no or a wrong person ends the letters.
  if not (p_status = any(case v_kind
    when 'Remove me' then array['Do not contact']
    when 'Wrong person' then array['Not interested','Do not contact']
    when 'Not interested' then array['Not interested','Do not contact']
    else array['Follow up later','Replied','Not interested','Do not contact'] end)) then
   if v_kind='Remove me' then
    raise exception 'A reply asking not to be contacted can only be saved as do not contact.' using errcode='22023';
   end if;
   raise exception 'A reply sorted as "%" cannot be saved as "%".',lower(v_kind),p_status using errcode='22023';
  end if;
 end if;

 -- Create the row before locking it so two first decisions cannot both start from New.
 -- A failed transition also rolls back this initialization.
 insert into public.kalling_sourcing_decisions(license_no,status,updated_by,updated_at)
 values (v_license,'New',v_actor,clock_timestamp()) on conflict (license_no) do nothing;
 select d.* into strict v_old from public.kalling_sourcing_decisions d where d.license_no=v_license for update;
 -- A staff role can change while another decision holds this lock.
 perform kalling_private.need_advisor();
 if p_status in ('Letter approved','Follow-up approved','Mailed') and coalesce(kalling_private.advisor_role(),'') not in ('owner','admin') then
  raise exception 'Only a firm owner or administrator can approve or mark a letter mailed.' using errcode='42501';
 end if;

 v_allowed=case v_old.status
  when 'New' then array['Letter drafted','Letter approved','Do not contact']
  when 'Letter drafted' then array['Letter drafted','Letter approved','Do not contact']
  when 'Letter approved' then array['Mailed','Do not contact']
  when 'Mailed' then array['Replied','Follow up later','Follow-up drafted','Not interested','Do not contact']
  when 'Replied' then array['Follow up later','Follow-up drafted','Not interested','Do not contact']
  when 'Follow up later' then array['Follow up later','Follow-up drafted','Replied','Not interested','Do not contact']
  when 'Follow-up drafted' then array['Follow-up drafted','Follow-up approved','Replied','Follow up later','Not interested','Do not contact']
  when 'Follow-up approved' then array['Mailed','Replied','Follow up later','Not interested','Do not contact']
  when 'Not interested' then array['Do not contact']
  else array[]::text[]
 end;
 if v_old.status='Do not contact' then
  raise exception 'This owner asked not to be contacted.' using errcode='55000';
 end if;
 if not (p_status=any(v_allowed)) then
  if p_status='Mailed' and v_old.approved_at is null then
   raise exception 'Approve the letter before marking it mailed.' using errcode='55000';
  end if;
  raise exception 'This owner is already at "%". Decisions only move forward.',v_old.status using errcode='55000';
 end if;

 if p_status=any(v_drafting) then
  -- A follow-up starts from a blank page, never from the letter already mailed.
  v_letter=case when p_status='Follow-up drafted' and not (v_old.status=any(v_drafting)) then p_letter else coalesce(p_letter,v_old.letter) end;
  if p_status='Follow-up drafted' and not (v_old.status=any(v_drafting)) and (v_letter is null or v_letter !~ '[^[:space:]]') then
   raise exception 'Write the follow-up letter before saving it.' using errcode='22023';
  end if;
 elsif p_letter is not null and p_letter is distinct from v_old.letter then
  raise exception 'The letter can only change when drafting or approving it.' using errcode='22023';
 elsif v_old.status in ('Follow-up drafted','Follow-up approved') and p_status<>'Mailed' then
  -- A reply arrived before the pending follow-up was mailed: that letter is withdrawn, and the record shows the last
  -- letter actually mailed again: the row keeps it as last_mailed (filled in by this update for letters mailed before
  -- it), with the history as a second source.
  v_letter=coalesce(v_old.last_mailed,(select e.detail->>'letter' from public.kalling_sourcing_events e
   where e.license_no=v_license and e.to_status='Mailed' and e.detail ? 'letter' order by e.id desc limit 1),v_old.letter);
 else
  v_letter=v_old.letter;
 end if;
 if p_status='Follow-up drafted' and p_reply is null and v_old.reply_text is null and v_old.letters>=3 then
  raise exception '3 letters without a reply is the limit. Close this owner instead.' using errcode='55000';
 end if;
 if p_status in ('Letter approved','Follow-up approved') then
  if v_letter is null or char_length(v_letter) not between 1 and 4000 or v_letter !~ '[^[:space:]]' then
   raise exception 'Draft the letter before approving it.' using errcode='22023';
  end if;
  if strpos(v_letter,'--')>0 then
   raise exception 'Use single hyphens before approving the letter.' using errcode='22023';
  end if;
  if v_letter ~ '\[[^]]{1,80}\]' then
   raise exception 'Fill in the part in [brackets] before approving.' using errcode='22023';
  end if;
  if strpos(v_letter,v_opt_out)=0 then
   raise exception 'Keep Kalling''s opt-out sentence word for word: "%"',v_opt_out using errcode='22023';
  end if;
 end if;

 v_follow=case when p_status='Follow up later' or p_follow_up is not null then p_follow_up else v_old.follow_up_on end;
 if p_status='Follow up later' and (v_follow is null or v_follow<(now() at time zone 'utc')::date) then
  raise exception 'Choose a follow-up date, today or later.' using errcode='22023';
 end if;

 v_at=clock_timestamp();
 update public.kalling_sourcing_decisions d set
  status=p_status,
  letter=v_letter,
  approved_by=case when p_status in ('Letter approved','Follow-up approved') then v_actor else v_old.approved_by end,
  approved_at=case when p_status in ('Letter approved','Follow-up approved') then v_at else v_old.approved_at end,
  mailed_at=case when p_status='Mailed' then v_at else v_old.mailed_at end,
  letters=case when p_status='Mailed' then v_old.letters+1 else v_old.letters end,
  last_mailed=case when p_status='Mailed' then v_letter else v_old.last_mailed end,
  note=coalesce(p_note,v_old.note),
  reply_text=case when p_reply is null then v_old.reply_text else v_text end,
  reply_channel=case when p_reply is null then v_old.reply_channel else v_channel end,
  reply_on=case when p_reply is null then v_old.reply_on else v_on end,
  reply_kind=case when p_reply is null then v_old.reply_kind else v_kind end,
  reply_evidence=case when p_reply is null then v_old.reply_evidence else nullif(v_evidence,'') end,
  reply_by=case when p_reply is null then v_old.reply_by else v_by end,
  follow_up_on=v_follow,
  updated_by=v_actor,
  updated_at=v_at
 where d.license_no=v_license returning d.* into v_new;
 insert into public.kalling_sourcing_events(license_no,from_status,to_status,"by",at,note,detail)
 values (v_license,v_old.status,p_status,v_actor,v_at,p_note,nullif(jsonb_strip_nulls(jsonb_build_object(
  'letter',case when p_status='Mailed' then v_letter end,
  'reply',case when p_reply is not null then jsonb_build_object('text',v_text,'channel',v_channel,'received_on',v_on,'kind',v_kind,'evidence',nullif(v_evidence,''),'by',v_by) end,
  'follow_up_on',case when p_status='Follow up later' then v_follow end)),'{}'::jsonb));
 return to_jsonb(v_new);
end
$$;

-- The first function keeps working for the steps it always knew, through the same rules.
create or replace function public.kalling_sourcing_decide(p_license text,p_status text,p_letter text,p_note text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform kalling_private.need_advisor();
 if p_status is null or p_status not in ('New','Letter drafted','Letter approved','Mailed','Replied','Not interested','Do not contact') then
  raise exception 'Choose a sourcing decision.' using errcode='22023';
 end if;
 return public.kalling_sourcing_step(p_license,p_status,p_letter,p_note,null,null);
end
$$;

revoke all on function public.kalling_sourcing_step(text,text,text,text,jsonb,date),public.kalling_sourcing_decide(text,text,text,text)
 from public,anon,authenticated,service_role;
grant execute on function public.kalling_sourcing_step(text,text,text,text,jsonb,date),public.kalling_sourcing_decide(text,text,text,text)
 to authenticated;

commit;
