-- The review form asks how the owner wants to hear from Kalling: an email, or a call at a time that suits them.
-- A person reads the preference and follows it. Nothing is scheduled or sent automatically, and no calendar service is added.
begin;
alter table public.kalling_leads
 add column contact_by text not null default '' check(contact_by in ('','Email','Call')),
 add column best_time text not null default '' check(best_time in ('','Weekday mornings','Weekday afternoons','Weekday evenings','Saturday mornings'));
-- Same as 20261115200805, plus the contact preference. A call needs a phone number.
create or replace function public.kalling_submit_lead(p jsonb) returns void language plpgsql security definer set search_path='' as $$
declare e text=lower(trim(coalesce(p->>'email','')));how text=coalesce(p->>'contactBy','');t text=coalesce(p->>'bestTime',''); begin
 if not coalesce((select s.intake_open from kalling_private.brokerage_settings s where s.id),false) then raise exception 'Seller inquiries are not open yet. Please email us instead.'; end if;
 if coalesce((p->>'consent')::boolean,false) is not true then raise exception 'Please agree to be contacted about your business.'; end if;
 if e!~'^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or length(e)>254 then raise exception 'Enter a valid email address.'; end if;
 if length(trim(coalesce(p->>'name','')))<2 then raise exception 'Enter your name.'; end if;
 if how not in ('','Email','Call') then raise exception 'Choose call or email.'; end if;
 if t not in ('','Weekday mornings','Weekday afternoons','Weekday evenings','Saturday mornings') then raise exception 'Choose a time to call.'; end if;
 if how='Call' and length(regexp_replace(coalesce(p->>'phone',''),'[^0-9]','','g'))<10 then raise exception 'Add a phone number so we can call you.'; end if;
 if (select count(*) from public.kalling_leads where email=e and created_at>now()-interval '1 day')>=3 then raise exception 'We already have your request. An advisor will be in touch within one business day.'; end if;
 if (select count(*) from public.kalling_leads where created_at>now()-interval '1 hour')>=60 then raise exception 'We are receiving many requests. Please try again in an hour.'; end if;
 insert into public.kalling_leads(name,email,phone,business_name,region,timing,message,valuation,source,contact_by,best_time)
  values(left(trim(p->>'name'),120),e,left(coalesce(p->>'phone',''),40),left(coalesce(p->>'businessName',''),160),
   case when p->>'region' in ('North Jersey','Central Jersey','South Jersey','Jersey Shore','New York City','Long Island','Hudson Valley','Westchester & Rockland') then p->>'region' else null end,
   left(coalesce(p->>'timing',''),60),left(coalesce(p->>'message',''),2000),case when jsonb_typeof(p->'valuation')='object' then p->'valuation' end,case when p->>'source'='contact' then 'contact' else 'valuation' end,how,case when how='Call' then t else '' end);
exception when not_null_violation then raise exception 'Choose where the business is based.';
end $$;
revoke all on function public.kalling_submit_lead(jsonb) from public;
grant execute on function public.kalling_submit_lead(jsonb) to anon,authenticated;
commit;
