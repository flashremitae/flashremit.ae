alter table public.demo_transfer_requests
  add column if not exists country_name text,
  add column if not exists sender_nationality_snapshot text,
  add column if not exists bank_account_reference_snapshot text,
  add column if not exists iban_snapshot text,
  add column if not exists swift_bic_snapshot text,
  add column if not exists mobile_number_snapshot text,
  add column if not exists city_snapshot text,
  add column if not exists account_type_snapshot text,
  add column if not exists routing_code_snapshot text,
  add column if not exists branch_name_snapshot text,
  add column if not exists invoice_snapshot_at timestamptz;

create or replace function public.submit_demo_transfer(p_beneficiary_id uuid,p_amount_aed numeric)
returns uuid language plpgsql security definer set search_path to ''
as $function$
declare
  v_user uuid:=auth.uid();
  v_beneficiary public.beneficiaries%rowtype;
  v_rate numeric;
  v_fee numeric;
  v_id uuid;
  v_environment text;
  v_live boolean;
  v_sender_nationality text;
begin
  if v_user is null then raise exception 'Please sign in to submit a demo transfer.'; end if;
  if p_amount_aed is null or p_amount_aed<100 or p_amount_aed>5000 then
    raise exception 'Demo transfer amount must be between AED 100 and AED 5,000.';
  end if;
  select current_environment,live_operations_enabled into v_environment,v_live
  from public.finance_environment_settings where singleton=true;
  if v_environment is distinct from 'test' or coalesce(v_live,true) then
    raise exception 'Demo submissions are available only while the finance environment is TEST and live operations are disabled.';
  end if;
  select * into v_beneficiary from public.beneficiaries
  where id=p_beneficiary_id and user_id=v_user;
  if not found then raise exception 'Choose one of your saved beneficiaries.'; end if;
  select rate_aed into v_rate from public.demo_rate_cards
  where payout_currency=btrim(v_beneficiary.payout_currency) and enabled=true;
  if v_rate is null or v_rate<=0 then
    raise exception 'No illustrative demo rate is configured for this destination currency.';
  end if;
  select k.nationality into v_sender_nationality
  from public.kyc_applications k where k.user_id=v_user
  order by k.submitted_at desc,k.created_at desc limit 1;
  v_fee:=case when p_amount_aed>=800 then 0 else 10 end;
  insert into public.demo_transfer_requests(
    user_id,beneficiary_id,recipient_name,country_code,country_name,payout_currency,payout_method,
    bank_name,bank_account_reference_snapshot,iban_snapshot,swift_bic_snapshot,
    mobile_number_snapshot,city_snapshot,account_type_snapshot,routing_code_snapshot,
    branch_name_snapshot,sender_nationality_snapshot,invoice_snapshot_at,
    amount_aed,fee_aed,total_payable_aed,exchange_rate,recipient_amount,
    transaction_environment,demo_only,rate_label
  ) values (
    v_user,v_beneficiary.id,v_beneficiary.recipient_name,btrim(v_beneficiary.country_code),
    v_beneficiary.country_name,btrim(v_beneficiary.payout_currency),v_beneficiary.payout_method,
    nullif(btrim(v_beneficiary.bank_name),''),v_beneficiary.bank_account_reference,
    v_beneficiary.iban,v_beneficiary.swift_bic,v_beneficiary.mobile_number,
    v_beneficiary.city,v_beneficiary.account_type,v_beneficiary.routing_code,
    v_beneficiary.branch_name,v_sender_nationality,now(),
    round(p_amount_aed,2),v_fee,round(p_amount_aed,2)+v_fee,v_rate,
    round(p_amount_aed*v_rate,2),'test',true,'Illustrative demo rate — not live FX'
  ) returning id into v_id;
  return v_id;
end;
$function$;
revoke all on function public.submit_demo_transfer(uuid,numeric) from public,anon;
grant execute on function public.submit_demo_transfer(uuid,numeric) to authenticated;
