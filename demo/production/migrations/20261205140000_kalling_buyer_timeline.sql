-- Buyers say when they mean to buy. Advisors see it, and it puts buyers who are ready first among equally good fits.
-- A profile saved without it keeps the timeline it had.
begin;
alter table public.kalling_buyers add column timeline text not null default '' check(timeline in ('','Ready now','Within 6 months','6 to 12 months','Just looking'));
-- Same as 20261115200805, plus the timeline.
create or replace function public.kalling_buyer_save_profile(p jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare b uuid; mail text; t text=p->>'timeline'; begin
 if not kalling_private.buyer_intake_allowed() and not exists(select 1 from public.kalling_buyers where user_id=auth.uid()) then raise exception 'Buyer registration is not open. Contact Kalling for private pilot access.' using errcode='42501';end if;
 select email into mail from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if mail is null then raise exception 'Sign in with a confirmed email first.' using errcode='42501'; end if;
 if t is not null and t not in ('Ready now','Within 6 months','6 to 12 months','Just looking') then raise exception 'Choose when you want to buy.'; end if;
 insert into public.kalling_buyers(user_id,email,name,phone,type,company,funds,financing,experience,regions,max_price,alerts,timeline)
  values(auth.uid(),lower(mail),trim(p->>'name'),left(coalesce(p->>'phone',''),40),p->>'type',left(coalesce(p->>'company',''),160),p->>'funds',
   coalesce((select array_agg(left(x,40)) from jsonb_array_elements_text(p->'financing') x),'{}'),trim(p->>'experience'),
   coalesce((select array_agg(x) from jsonb_array_elements_text(p->'regions') x),'{}'),greatest(0,coalesce((p->>'maxPrice')::bigint,0)),coalesce((p->>'alerts')::boolean,true),coalesce(t,''))
 on conflict(user_id) do update set name=excluded.name,phone=excluded.phone,type=excluded.type,company=excluded.company,funds=excluded.funds,financing=excluded.financing,experience=excluded.experience,regions=excluded.regions,max_price=excluded.max_price,alerts=excluded.alerts,timeline=case when t is null then public.kalling_buyers.timeline else excluded.timeline end
 returning id into b;
 return b;
end $$;
revoke all on function public.kalling_buyer_save_profile(jsonb) from public,anon;
grant execute on function public.kalling_buyer_save_profile(jsonb) to authenticated;
commit;
