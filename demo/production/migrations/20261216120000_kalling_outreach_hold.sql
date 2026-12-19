-- Outreach waits for the attorney (Dec 16, review of #112). In the hosted database every letter or email approved or
-- marked sent is real outreach, so none can be until Kalling's attorney has cleared it and Karan has recorded that
-- here. The hold is enforced on the table itself, so no app, function or future change can step around it. Opt-outs,
-- drafts and replies are never held. The local demo, which saves nothing, is not affected.
-- Needs 20261216110000_kalling_sourcing_email first (it reads the channel column).
--
-- To record the clearance once you have it in writing (SQL Editor, as the project owner):
--   insert into kalling_private.outreach_clearance(covers,cleared_on,attorney,note)
--   values (array['Letter','Email'],'2027-01-15','Name of the firm','What the opinion covers');
-- Use array['Letter'] if only printed letters are cleared. The latest row is the one in force: to withdraw email,
-- insert a new row without it.
begin;

create table kalling_private.outreach_clearance(
 id bigint generated always as identity primary key,
 covers text[] not null check (cardinality(covers) between 1 and 2 and covers <@ array['Letter','Email']),
 cleared_on date not null,
 attorney text not null check (char_length(btrim(attorney)) between 2 and 200),
 note text not null default '' check (char_length(note)<=1000),
 recorded_at timestamptz not null default now()
);
revoke all on kalling_private.outreach_clearance from public,anon,authenticated;

-- What the app shows: the latest clearance, or null. Advisors only.
create function public.kalling_outreach_clearance() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform kalling_private.need_advisor();
 return (select jsonb_build_object('covers',c.covers,'cleared_on',c.cleared_on,'attorney',c.attorney)
  from kalling_private.outreach_clearance c order by c.id desc limit 1);
end
$$;

create function kalling_private.sourcing_outreach_hold() returns trigger
language plpgsql set search_path='' as $$
declare v_channel text;
begin
 if new.status in ('Letter approved','Follow-up approved','Mailed') and (tg_op='INSERT' or new.status is distinct from old.status) then
  v_channel=coalesce(new.channel,'Letter');
  -- The latest clearance is the one in force, for reading and for this check alike: a newer, narrower clearance
  -- withdraws what an older one allowed (third review of #112).
  if not coalesce((select v_channel=any(c.covers) from kalling_private.outreach_clearance c order by c.id desc limit 1),false) then
   raise exception '%',case when exists(select 1 from kalling_private.outreach_clearance)
    then 'Kalling''s attorney has not cleared '||case v_channel when 'Email' then 'email' else 'printed letters' end||' yet. Draft it now; approving and sending wait.'
    else 'Approving and mailing wait until Kalling''s attorney clears outreach in New Jersey and New York. Draft letters now.' end
    using errcode='55000';
  end if;
 end if;
 return new;
end
$$;
create trigger kalling_sourcing_outreach_hold
 before insert or update on public.kalling_sourcing_decisions
 for each row execute function kalling_private.sourcing_outreach_hold();
alter table public.kalling_sourcing_decisions enable always trigger kalling_sourcing_outreach_hold;

revoke all on function kalling_private.sourcing_outreach_hold(),public.kalling_outreach_clearance() from public,anon,authenticated,service_role;
grant execute on function public.kalling_outreach_clearance() to authenticated;

commit;
