-- Illustrative demo FX fixtures. These are not live customer rates and are only used by the isolated demo-transfer RPC.
create table if not exists public.demo_rate_cards (
  payout_currency text primary key,
  rate_aed numeric(18,8) not null check (rate_aed > 0),
  rate_label text not null default 'Illustrative demo rate — not live FX',
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.demo_rate_cards enable row level security;
revoke all on public.demo_rate_cards from anon, authenticated;
insert into public.demo_rate_cards(payout_currency,rate_aed,rate_label,enabled) values
 ('INR',25.10041200,'Illustrative demo rate — not live FX',true),
 ('PKR',75.14420000,'Illustrative demo rate — not live FX',true),
 ('NPR',39.95400000,'Illustrative demo rate — not live FX',true),
 ('BDT',33.96220000,'Illustrative demo rate — not live FX',true),
 ('LKR',90.53700000,'Illustrative demo rate — not live FX',true),
 ('CNY',1.82624558,'Illustrative demo rate — not live FX',true),
 ('VND',7095.90000000,'Illustrative demo rate — not live FX',true),
 ('THB',9.26040000,'Illustrative demo rate — not live FX',true),
 ('MYR',1.13857000,'Illustrative demo rate — not live FX',true),
 ('SGD',0.35480000,'Illustrative demo rate — not live FX',true),
 ('EUR',0.25330000,'Illustrative demo rate — not live FX',true),
 ('GBP',0.21191300,'Illustrative demo rate — not live FX',true),
 ('USD',0.27225700,'Illustrative demo rate — not live FX',true),
 ('CAD',0.39418100,'Illustrative demo rate — not live FX',true),
 ('AUD',0.42490000,'Illustrative demo rate — not live FX',true)
on conflict (payout_currency) do update set rate_aed=excluded.rate_aed,rate_label=excluded.rate_label,enabled=excluded.enabled,updated_at=now();
alter table public.demo_transfer_requests add column if not exists rate_label text not null default 'Illustrative demo rate — not live FX';

create or replace function public.submit_demo_transfer(p_beneficiary_id uuid,p_amount_aed numeric)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
 v_user uuid:=auth.uid(); v_beneficiary public.beneficiaries%rowtype; v_rate numeric; v_fee numeric; v_id uuid; v_environment text; v_live boolean;
begin
 if v_user is null then raise exception 'Please sign in to submit a demo transfer.'; end if;
 if p_amount_aed is null or p_amount_aed<100 or p_amount_aed>5000 then raise exception 'Demo transfer amount must be between AED 100 and AED 5,000.'; end if;
 select current_environment,live_operations_enabled into v_environment,v_live from public.finance_environment_settings where singleton=true;
 if v_environment is distinct from 'test' or coalesce(v_live,true) then raise exception 'Demo submissions are available only while the finance environment is TEST and live operations are disabled.'; end if;
 select * into v_beneficiary from public.beneficiaries where id=p_beneficiary_id and user_id=v_user;
 if not found then raise exception 'Choose one of your saved beneficiaries.'; end if;
 select rate_aed into v_rate from public.demo_rate_cards where payout_currency=btrim(v_beneficiary.payout_currency) and enabled=true;
 if v_rate is null or v_rate<=0 then raise exception 'No illustrative demo rate is configured for this destination currency.'; end if;
 v_fee:=case when p_amount_aed>=800 then 0 else 10 end;
 insert into public.demo_transfer_requests(user_id,beneficiary_id,recipient_name,country_code,payout_currency,payout_method,bank_name,amount_aed,fee_aed,total_payable_aed,exchange_rate,recipient_amount,transaction_environment,demo_only,rate_label)
 values(v_user,v_beneficiary.id,v_beneficiary.recipient_name,btrim(v_beneficiary.country_code),btrim(v_beneficiary.payout_currency),v_beneficiary.payout_method,nullif(btrim(v_beneficiary.bank_name),''),round(p_amount_aed,2),v_fee,round(p_amount_aed,2)+v_fee,v_rate,round(p_amount_aed*v_rate,2),'test',true,'Illustrative demo rate — not live FX')
 returning id into v_id;
 return v_id;
end;
$$;
revoke all on function public.submit_demo_transfer(uuid,numeric) from public,anon;
grant execute on function public.submit_demo_transfer(uuid,numeric) to authenticated;
