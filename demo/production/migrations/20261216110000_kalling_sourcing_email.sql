-- Letters by email (Dec 16). Each owner's next letter can go on paper or as an email. Kalling never sends email: an
-- approved email is copied or opened in the advisor's own email app, and someone marks it sent ("Mailed"), exactly as
-- with a paper letter. Before an email can be approved it needs the owner's address, a subject line, the opt-out
-- sentence, the solicitation line and Kalling's postal address, the parts business email must carry (FTC, CAN-SPAM).
-- Keep the rules in step with demo/lib/emails.ts (emailProblem) and demo/lib/sourcing.ts (setChannel).
-- Needs 20261216090000_kalling_sourcing_replies first.
begin;

alter table public.kalling_sourcing_decisions
 add column channel text not null default 'Letter' check (channel in ('Letter','Email')),
 add column email_to text check (email_to is null or (char_length(email_to)<=254 and email_to ~ '^[^[:space:]@,;<>"]+@[^[:space:]@,;<>"]+\.[A-Za-z]{2,}$')),
 -- How the last letter actually went out, so a withdrawn follow-up puts the channel back too.
 add column last_channel text check (last_channel in ('Letter','Email')),
 add column last_email_to text check (last_email_to is null or char_length(last_email_to)<=254),
 -- Every address this record has ever emailed, so an opt-out covers all of them, not only the latest.
 add column emailed_to text[] not null default '{}' check (cardinality(emailed_to)<=50);

-- An address someone asked us not to write to is off limits under every record, not only the one they answered: any
-- address that record used or ever emailed, and any address written in the reply that asked us to stop.
create function kalling_private.email_opted_out(p_email text,p_license text) returns boolean
language sql stable set search_path='' as $$
 select p_email is not null and exists(select 1 from public.kalling_sourcing_decisions d where d.status='Do not contact'
  and d.license_no<>p_license and (lower(p_email) in (lower(d.email_to),lower(d.last_email_to))
   or lower(p_email)=any(select lower(x) from unnest(d.emailed_to) x)
   -- Whole addresses written in the reply: "backoffice@example.com" never stands for "office@example.com".
   -- Each word of the reply, brackets, quotes, end punctuation and anything before a colon (mailto:, Address:, Dirección:) set aside, that the recipient rule accepts: whole
   -- addresses only, so joséowner@ and o'connor@ stay whole and never stand for owner@ or connor@.
   or lower(p_email) in (select lower(w) from (select regexp_replace(regexp_replace(regexp_replace(tok,'^[^@]*:',''),'^[(\[{''"`‘“]*',''),'[)\]}''"`’”.,;:!?]+$','') w
     from regexp_split_to_table(coalesce(d.reply_text,''),'[[:space:],;<>"]+') tok) x
     where w ~ '^[^[:space:]@,;<>"]+@[^[:space:]@,;<>"]+\.[A-Za-z]{2,}$')));
$$;

-- How the next letter goes, and to whom. Only while nothing is approved: an approved letter or email goes out as
-- approved.
create function public.kalling_sourcing_channel(p_license text,p_channel text,p_email text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_license text;
 v_actor text;
 v_old public.kalling_sourcing_decisions;
 v_new public.kalling_sourcing_decisions;
 v_email text;
begin
 perform kalling_private.need_advisor();
 v_actor=kalling_private.actor_name();
 if coalesce(v_actor,'Unknown')='Unknown' or v_actor !~ '[^[:space:]]' then
  raise exception 'Sign in with a named advisor account.' using errcode='42501';
 end if;
 v_license=upper(btrim(regexp_replace(coalesce(p_license,''),'[[:space:]]+',' ','g')));
 if char_length(v_license) not between 1 and 40 then
  raise exception 'Use a license number between 1 and 40 characters.' using errcode='22023';
 end if;
 if p_channel is null or p_channel not in ('Letter','Email') then
  raise exception 'Send it as a letter or an email.' using errcode='22023';
 end if;
 v_email=nullif(lower(btrim(regexp_replace(coalesce(p_email,''),'[[:space:]]+',' ','g'))),'');
 if p_channel='Email' and v_email is not null and (char_length(v_email)>254 or v_email !~ '^[^[:space:]@,;<>"]+@[^[:space:]@,;<>"]+\.[A-Za-z]{2,}$') then
  raise exception 'Use an email address like owner@example.com.' using errcode='22023';
 end if;
 if p_channel='Email' and kalling_private.email_opted_out(v_email,v_license) then
  raise exception 'Someone at this email address asked not to be contacted. Kalling will not write to it.' using errcode='55000';
 end if;

 insert into public.kalling_sourcing_decisions(license_no,status,updated_by,updated_at)
 values (v_license,'New',v_actor,clock_timestamp()) on conflict (license_no) do nothing;
 select d.* into strict v_old from public.kalling_sourcing_decisions d where d.license_no=v_license for update;
 perform kalling_private.need_advisor();
 if v_old.status='Do not contact' then
  raise exception 'This owner asked not to be contacted.' using errcode='55000';
 end if;
 if v_old.status in ('Letter approved','Follow-up approved') then
  raise exception 'This letter is already approved, so how it is sent cannot change now.' using errcode='55000';
 end if;
 if v_old.status='Not interested' then
  raise exception 'This owner is at "Not interested": nothing more is sent.' using errcode='55000';
 end if;

 update public.kalling_sourcing_decisions d set
  channel=p_channel,
  email_to=case when p_channel='Letter' then null else coalesce(v_email,v_old.email_to) end,
  updated_by=v_actor,
  updated_at=clock_timestamp()
 where d.license_no=v_license returning d.* into v_new;
 return to_jsonb(v_new);
end
$$;

-- Approving checks that the letter still goes the way, and to the address, the approver saw. The rules trigger below
-- refuses to approve an email any other way.
create function public.kalling_sourcing_approve(p_license text,p_status text,p_letter text,p_note text,p_channel text,p_email text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_license text;
 v_row public.kalling_sourcing_decisions;
 v_out jsonb;
begin
 perform kalling_private.need_advisor();
 if p_status is null or p_status not in ('Letter approved','Follow-up approved') then
  raise exception 'Use this only to approve a letter or email.' using errcode='22023';
 end if;
 v_license=upper(btrim(regexp_replace(coalesce(p_license,''),'[[:space:]]+',' ','g')));
 select d.* into v_row from public.kalling_sourcing_decisions d where d.license_no=v_license for update;
 if coalesce(v_row.channel,'Letter') is distinct from coalesce(p_channel,'Letter')
  or (coalesce(p_channel,'Letter')='Email' and v_row.email_to is distinct from nullif(lower(btrim(coalesce(p_email,''))),'')) then
  raise exception 'How this letter is sent changed while you were reading it. It now goes %. Check it and approve again.',
   case when coalesce(v_row.channel,'Letter')='Email' then 'by email to '||coalesce(v_row.email_to,'no address yet') else 'as a printed letter' end using errcode='40001';
 end if;
 perform set_config('kalling.approve_recipient',coalesce(v_row.email_to,''),true);
 v_out=public.kalling_sourcing_step(p_license,p_status,p_letter,p_note,null,null);
 perform set_config('kalling.approve_recipient','',true);
 return v_out;
end
$$;

-- The approval rules for email, on every write path: the step function, the first decide function and anything later.
create function kalling_private.sourcing_email_rules() returns trigger
language plpgsql set search_path='' as $$
declare
 v_subject text;
 v_body text;
begin
 if tg_op='UPDATE' and old.status in ('Letter approved','Follow-up approved') and new.status=old.status
  and (new.channel,new.email_to) is distinct from (old.channel,old.email_to) then
  raise exception 'This letter is already approved, so how it is sent cannot change now.' using errcode='55000';
 end if;
 if new.status in ('Letter approved','Follow-up approved') and (tg_op='INSERT' or new.status is distinct from old.status or new.letter is distinct from old.letter) then
  if new.channel='Email' then
   if new.email_to is null then
    raise exception 'Add the owner''s email address before approving.' using errcode='22023';
   end if;
   if coalesce(current_setting('kalling.approve_recipient',true),'')<>new.email_to then
    raise exception 'Approve an email from the letter screen, which shows the address it goes to.' using errcode='42501';
   end if;
   if kalling_private.email_opted_out(new.email_to,new.license_no) then
    raise exception 'Someone at this email address asked not to be contacted. Kalling will not write to it.' using errcode='55000';
   end if;
   v_subject=substring(coalesce(new.letter,'') from '^Subject: ([^\n]*)\n');
   if v_subject is null or char_length(btrim(v_subject)) not between 3 and 120 then
    raise exception 'Start the email with a subject line of 3 to 120 characters: "Subject: ...".' using errcode='22023';
   end if;
   v_body=substring(new.letter from '^Subject: [^\n]*\n(.*)$');
   if strpos(v_body,'This email is a business solicitation from Kalling.')=0 then
    raise exception 'Keep the line "This email is a business solicitation from Kalling."' using errcode='22023';
   end if;
   if v_body !~ 'This email is a business solicitation from Kalling\. Kalling, ([0-9]{1,6} |P\.? ?O\.? Box [0-9]+)[^\n]*, [A-Z]{2} [0-9]{5}(-[0-9]{4})?\.' then
    raise exception 'After "Kalling," add its postal address on one line, like "12 Main Street, Edison, NJ 08817." Business email must carry one.' using errcode='22023';
   end if;
  elsif new.letter ~ '^Subject: ' then
   raise exception 'This draft is an email. Choose email as the way to send it, or turn it back into a letter.' using errcode='22023';
  end if;
 end if;
 if tg_op='UPDATE' and new.status='Mailed' and old.status is distinct from 'Mailed' then
  -- An approved email is still never sent once someone at its address has opted out, under any record.
  if new.channel='Email' and kalling_private.email_opted_out(new.email_to,new.license_no) then
   raise exception 'Someone at this email address asked not to be contacted since this email was approved. Do not send it.' using errcode='55000';
  end if;
  new.last_channel=new.channel;new.last_email_to=case when new.channel='Email' then new.email_to end;
  if new.channel='Email' and not (lower(new.email_to)=any(select lower(x) from unnest(new.emailed_to) x)) then
   new.emailed_to=new.emailed_to||new.email_to;
  end if;
 end if;
 -- A reply withdraws a pending follow-up: the record goes back to how the last letter actually went out.
 if tg_op='UPDATE' and old.status in ('Follow-up drafted','Follow-up approved') and new.status not in ('Follow-up drafted','Follow-up approved','Mailed') then
  -- An opt-out keeps the pending address too: it joins emailed_to before the record goes back, so email_opted_out
  -- still finds it under any other record (Codex review of #111).
  if new.status='Do not contact' and old.channel='Email' and old.email_to is not null
     and not (lower(old.email_to)=any(select lower(x) from unnest(coalesce(new.emailed_to,'{}')) x)) then
   new.emailed_to=coalesce(new.emailed_to,'{}')||old.email_to;
  end if;
  new.channel=coalesce(old.last_channel,'Letter');new.email_to=old.last_email_to;
 end if;
 return new;
end
$$;
create trigger kalling_sourcing_email_rules
 before insert or update on public.kalling_sourcing_decisions
 for each row execute function kalling_private.sourcing_email_rules();
alter table public.kalling_sourcing_decisions enable always trigger kalling_sourcing_email_rules;

-- The history says how each letter went out, and to which address when it was an email.
create function kalling_private.sourcing_event_channel() returns trigger
language plpgsql set search_path='' as $$
declare v_channel text; v_email text;
begin
 if new.to_status='Mailed' then
  select d.channel,d.email_to into v_channel,v_email from public.kalling_sourcing_decisions d where d.license_no=new.license_no;
  if v_channel='Email' then
   new.detail=coalesce(new.detail,'{}'::jsonb)||jsonb_build_object('channel','Email','email_to',v_email);
  end if;
 end if;
 return new;
end
$$;
create trigger kalling_sourcing_event_channel
 before insert on public.kalling_sourcing_events
 for each row execute function kalling_private.sourcing_event_channel();
alter table public.kalling_sourcing_events enable always trigger kalling_sourcing_event_channel;

revoke all on function kalling_private.sourcing_email_rules(),kalling_private.sourcing_event_channel(),kalling_private.email_opted_out(text,text)
 from public,anon,authenticated,service_role;
revoke all on function public.kalling_sourcing_channel(text,text,text),public.kalling_sourcing_approve(text,text,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.kalling_sourcing_approve(text,text,text,text,text,text) to authenticated;
grant execute on function public.kalling_sourcing_channel(text,text,text) to authenticated;

commit;
