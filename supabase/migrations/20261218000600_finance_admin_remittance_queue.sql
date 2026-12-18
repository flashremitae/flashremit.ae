-- Give Finance Admin a narrowly scoped, read-only international transfer queue.
-- The function deliberately omits beneficiary snapshots and payout account details;
-- those remain available through the separately controlled payout-instruction workflow.

create or replace function public.admin_list_finance_remittances()
returns table (
  id uuid,
  user_id uuid,
  amount_aed numeric,
  fee_aed numeric,
  total_payable_aed numeric,
  payout_currency character,
  exchange_rate numeric,
  recipient_amount numeric,
  status text,
  remittance_reference text,
  created_at timestamptz,
  reward_mode text,
  reward_currency text,
  reward_amount_local numeric,
  reward_slot_status text,
  transaction_environment text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null or not exists (
    select 1
    from public.user_roles ur
    where ur.user_id = v_actor
      and ur.role in ('finance', 'super_admin')
  ) then
    raise exception 'Finance administration access is required.';
  end if;

  return query
  select
    r.id, r.user_id, r.amount_aed, r.fee_aed, r.total_payable_aed,
    r.payout_currency, r.exchange_rate, r.recipient_amount, r.status,
    r.remittance_reference, r.created_at, r.reward_mode, r.reward_currency,
    r.reward_amount_local, r.reward_slot_status, r.transaction_environment
  from public.remittance_requests r
  order by r.created_at desc;
end;
$function$;

revoke all on function public.admin_list_finance_remittances() from public, anon;
grant execute on function public.admin_list_finance_remittances() to authenticated;
