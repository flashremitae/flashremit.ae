alter table public.remittance_requests
  add column if not exists sender_nationality_snapshot text,
  add column if not exists recipient_name_snapshot text,
  add column if not exists country_code_snapshot text,
  add column if not exists country_name_snapshot text,
  add column if not exists payout_method_snapshot text,
  add column if not exists bank_name_snapshot text,
  add column if not exists bank_account_reference_snapshot text,
  add column if not exists iban_snapshot text,
  add column if not exists swift_bic_snapshot text,
  add column if not exists mobile_number_snapshot text,
  add column if not exists city_snapshot text,
  add column if not exists account_type_snapshot text,
  add column if not exists routing_code_snapshot text,
  add column if not exists branch_name_snapshot text,
  add column if not exists invoice_snapshot_at timestamptz;

create or replace function public.confirm_remittance_quote(
  p_quote_id uuid,
  p_passcode text,
  p_idempotency_key uuid
)
returns uuid language plpgsql security definer set search_path to ''
as $function$
declare
  v_user uuid := auth.uid();
  v_quote public.remittance_quotes%rowtype;
  v_beneficiary public.beneficiaries%rowtype;
  v_request_id uuid;
  v_latest_kyc_status text;
  v_sender_nationality text;
begin
  if v_user is null then raise exception 'Customer sign-in is required.'; end if;
  if p_idempotency_key is null then raise exception 'A confirmation idempotency key is required.'; end if;
  perform public.assert_wallet_passcode(v_user,p_passcode);
  select * into v_quote from public.remittance_quotes q where q.id=p_quote_id and q.user_id=v_user for update;
  if not found then raise exception 'Remittance quote not found.'; end if;
  if v_quote.status='consumed' then
    if v_quote.idempotency_key=p_idempotency_key then return v_quote.remittance_request_id; end if;
    raise exception 'This quote has already been used.';
  end if;
  if v_quote.status<>'issued' then raise exception 'This quote is no longer available.'; end if;
  if v_quote.expires_at<=now() then
    update public.remittance_quotes set status='expired' where id=v_quote.id;
    raise exception 'This quote has expired. Request a new quote before confirming.';
  end if;
  select k.status,k.nationality into v_latest_kyc_status,v_sender_nationality
  from public.kyc_applications k where k.user_id=v_user
  order by k.submitted_at desc,k.created_at desc limit 1;
  if v_latest_kyc_status is distinct from 'approved' then
    raise exception 'Your latest KYC application must be approved before confirming a remittance.';
  end if;
  select * into v_beneficiary from public.beneficiaries b
  where b.id=v_quote.beneficiary_id and b.user_id=v_user;
  if not found then raise exception 'Saved beneficiary details are no longer available.'; end if;
  if exists(select 1 from public.remittance_quotes q where q.user_id=v_user and q.idempotency_key=p_idempotency_key and q.id<>v_quote.id) then
    raise exception 'This confirmation key has already been used.';
  end if;
  v_request_id:=public.create_remittance_request(
    v_quote.beneficiary_id,v_quote.amount_aed,v_quote.fee_aed,
    v_quote.payout_currency,v_quote.exchange_rate,v_quote.recipient_amount,
    v_quote.reward_mode,coalesce(v_quote.reward_currency,'')
  );
  update public.remittance_requests
  set sender_nationality_snapshot=v_sender_nationality,
      recipient_name_snapshot=v_beneficiary.recipient_name,
      country_code_snapshot=v_beneficiary.country_code::text,
      country_name_snapshot=v_beneficiary.country_name,
      payout_method_snapshot=v_beneficiary.payout_method,
      bank_name_snapshot=v_beneficiary.bank_name,
      bank_account_reference_snapshot=v_beneficiary.bank_account_reference,
      iban_snapshot=v_beneficiary.iban,
      swift_bic_snapshot=v_beneficiary.swift_bic,
      mobile_number_snapshot=v_beneficiary.mobile_number,
      city_snapshot=v_beneficiary.city,
      account_type_snapshot=v_beneficiary.account_type,
      routing_code_snapshot=v_beneficiary.routing_code,
      branch_name_snapshot=v_beneficiary.branch_name,
      invoice_snapshot_at=now()
  where id=v_request_id and user_id=v_user;
  update public.remittance_quotes
  set status='consumed',idempotency_key=p_idempotency_key,remittance_request_id=v_request_id,consumed_at=now()
  where id=v_quote.id and user_id=v_user and status='issued';
  if not found then raise exception 'Quote confirmation could not be finalized.'; end if;
  return v_request_id;
end;
$function$;
revoke all on function public.confirm_remittance_quote(uuid,text,uuid) from public,anon;
grant execute on function public.confirm_remittance_quote(uuid,text,uuid) to authenticated;
