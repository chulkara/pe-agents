-- Document requests open when the owner signs the engagement letter, not after Kalling countersigns (Karan, Dec 7:
-- item 5 of the seller friction audit). The owner can start gathering files the moment they commit; the letter is
-- still countersigned as before, and the deal still becomes Engaged only then. Voiding a letter the owner already
-- signed leaves the requests open: the owner's own files stay visible to them, and an advisor can hide the requests
-- again with kalling_portal_set_gate. Run once in the Supabase SQL Editor; safe to run again.
begin;

create or replace function public.kalling_letter_sign(p_letter uuid,p_name text,p_agree boolean) returns void language plpgsql security definer set search_path='' as $$
declare l public.kalling_portal_letters; mail text; begin
 select * into l from public.kalling_portal_letters where id=p_letter for update;
 perform kalling_private.portal_need(l.portal_id,array['seller']);
 if l.status not in ('Ready to sign','Viewed by owner') then raise exception 'This letter is not waiting for your signature.'; end if;
 if not coalesce(p_agree,false) then raise exception 'Agree to sign electronically first.'; end if;
 if not kalling_private.same_name(p_name,l.input->>'ownerName') then raise exception 'Type your full name exactly as it appears on the letter: %',l.input->>'ownerName'; end if;
 select lower(email) into mail from auth.users where id=auth.uid();
 update public.kalling_portal_letters set status='Signed by owner',events=kalling_private.letter_event(l,'Signed by owner'),updated_at=now(),
  owner_signature=jsonb_build_object('name',regexp_replace(trim(p_name),'\s+',' ','g'),'email',mail,'at',now(),'consent',true) where id=l.id;
 -- New: the owner's signature opens their document requests.
 update public.kalling_portals set requests_hidden=false where id=l.portal_id;
end $$;

-- An advisor may open requests by hand once the owner has signed, as well as after countersigning.
create or replace function public.kalling_portal_set_gate(p_portal uuid,p_hidden boolean) returns void language plpgsql security definer set search_path='' as $$
begin perform kalling_private.portal_need(p_portal,array['firm-write']);
 if not coalesce(p_hidden,false) and exists(select 1 from public.kalling_portal_letters where portal_id=p_portal and status not in ('Void','Signed by owner','Countersigned')) then raise exception 'Requests open when the owner signs the letter.'; end if;
 update public.kalling_portals set requests_hidden=coalesce(p_hidden,false) where id=p_portal;
end $$;

revoke all on function public.kalling_letter_sign(uuid,text,boolean),public.kalling_portal_set_gate(uuid,boolean) from public,anon;
grant execute on function public.kalling_letter_sign(uuid,text,boolean),public.kalling_portal_set_gate(uuid,boolean) to authenticated;

commit;
