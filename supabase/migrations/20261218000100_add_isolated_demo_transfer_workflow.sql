-- Isolated demo transfers: no customer wallet, remittance ledger, partner payout or settlement writes.
create table if not exists public.demo_transfer_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  beneficiary_id uuid not null references public.beneficiaries(id),
  recipient_name text not null,
  country_code text not null,
  payout_currency text not null,
  payout_method text not null,
  bank_name text,
  amount_aed numeric(12,2) not null check (amount_aed between 100 and 5000),
  fee_aed numeric(12,2) not null check (fee_aed >= 0),
  total_payable_aed numeric(12,2) not null check (total_payable_aed = amount_aed + fee_aed),
  exchange_rate numeric(18,8) not null check (exchange_rate > 0),
  recipient_amount numeric(18,2) not null check (recipient_amount > 0),
  status text not null default 'submitted'
    check (status in ('submitted','amount_verified','processing_simulated','completed_demo','rejected_demo')),
  transaction_environment text not null default 'test' check (transaction_environment = 'test'),
  demo_only boolean not null default true check (demo_only = true),
  admin_notes text,
  last_action_by uuid references auth.users(id),
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  processed_by uuid references auth.users(id),
  processed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists demo_transfer_requests_user_created_idx on public.demo_transfer_requests(user_id, created_at desc);
create index if not exists demo_transfer_requests_status_created_idx on public.demo_transfer_requests(status, created_at desc);
alter table public.demo_transfer_requests enable row level security;
drop policy if exists "Customers can read their own demo transfers" on public.demo_transfer_requests;
create policy "Customers can read their own demo transfers" on public.demo_transfer_requests for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.demo_transfer_requests from anon, authenticated;
grant select on public.demo_transfer_requests to authenticated;

create or replace function public.submit_demo_transfer(p_beneficiary_id uuid, p_amount_aed numeric)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_beneficiary public.beneficiaries%rowtype;
  v_rate numeric;
  v_fee numeric;
  v_id uuid;
  v_environment text;
  v_live boolean;
begin
  if v_user is null then raise exception 'Please sign in to submit a demo transfer.'; end if;
  if p_amount_aed is null or p_amount_aed < 100 or p_amount_aed > 5000 then raise exception 'Demo transfer amount must be between AED 100 and AED 5,000.'; end if;
  select current_environment, live_operations_enabled into v_environment, v_live from public.finance_environment_settings where singleton = true;
  if v_environment is distinct from 'test' or coalesce(v_live, true) then raise exception 'Demo submissions are available only while the finance environment is TEST and live operations are disabled.'; end if;
  select * into v_beneficiary from public.beneficiaries where id = p_beneficiary_id and user_id = v_user;
  if not found then raise exception 'Choose one of your saved beneficiaries.'; end if;
  select rate_aed into v_rate from public.remittance_rate_cards
   where payout_currency = btrim(v_beneficiary.payout_currency) and status = 'published'
     and valid_from <= now() and valid_until > now()
   order by valid_from desc, created_at desc limit 1;
  if v_rate is null or v_rate <= 0 then raise exception 'No currently published demo rate is available for this destination currency.'; end if;
  v_fee := case when p_amount_aed >= 800 then 0 else 10 end;
  insert into public.demo_transfer_requests(user_id,beneficiary_id,recipient_name,country_code,payout_currency,payout_method,bank_name,amount_aed,fee_aed,total_payable_aed,exchange_rate,recipient_amount,transaction_environment,demo_only)
  values(v_user,v_beneficiary.id,v_beneficiary.recipient_name,btrim(v_beneficiary.country_code),btrim(v_beneficiary.payout_currency),v_beneficiary.payout_method,nullif(btrim(v_beneficiary.bank_name),''),round(p_amount_aed,2),v_fee,round(p_amount_aed,2)+v_fee,v_rate,round(p_amount_aed*v_rate,2),'test',true)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.admin_list_demo_transfers()
returns setof public.demo_transfer_requests language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid();
begin
  if v_actor is null or not exists(select 1 from public.user_roles ur where ur.user_id=v_actor and ur.role in ('super_admin','finance')) then raise exception 'Demo transfer administration access is required.'; end if;
  return query select d.* from public.demo_transfer_requests d order by d.created_at desc limit 500;
end;
$$;

create or replace function public.admin_update_demo_transfer(p_request_id uuid,p_action text,p_notes text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_role text;
  v_row public.demo_transfer_requests%rowtype;
begin
  if v_actor is null then raise exception 'Sign in required.'; end if;
  select ur.role into v_role from public.user_roles ur where ur.user_id=v_actor and ur.role in ('super_admin','finance') order by case ur.role when 'super_admin' then 1 else 2 end limit 1;
  if v_role is null then raise exception 'Demo transfer administration access is required.'; end if;
  select * into v_row from public.demo_transfer_requests where id=p_request_id for update;
  if not found then raise exception 'Demo transfer not found.'; end if;
  if p_action='verify_details' then
    if v_row.status<>'submitted' then raise exception 'Only newly submitted demo transfers can be verified.'; end if;
    update public.demo_transfer_requests set status='amount_verified',verified_by=v_actor,verified_at=now(),last_action_by=v_actor,admin_notes=nullif(btrim(p_notes),''),updated_at=now() where id=p_request_id;
  elsif p_action='start_simulation' then
    if v_role<>'super_admin' or v_row.status<>'amount_verified' then raise exception 'Only Super Admin can start simulated processing after Finance verification.'; end if;
    update public.demo_transfer_requests set status='processing_simulated',processed_by=v_actor,processed_at=now(),last_action_by=v_actor,admin_notes=nullif(btrim(p_notes),''),updated_at=now() where id=p_request_id;
  elsif p_action='complete_demo' then
    if v_role<>'super_admin' or v_row.status<>'processing_simulated' then raise exception 'Only Super Admin can complete a demo after simulated processing.'; end if;
    update public.demo_transfer_requests set status='completed_demo',completed_at=now(),last_action_by=v_actor,admin_notes=nullif(btrim(p_notes),''),updated_at=now() where id=p_request_id;
  elsif p_action='reject_demo' then
    if v_role<>'super_admin' or v_row.status not in ('submitted','amount_verified') then raise exception 'Only Super Admin can reject a submitted or verified demo transfer.'; end if;
    update public.demo_transfer_requests set status='rejected_demo',last_action_by=v_actor,admin_notes=nullif(btrim(p_notes),''),updated_at=now() where id=p_request_id;
  else raise exception 'Unsupported demo transfer action.';
  end if;
  return p_request_id;
end;
$$;
revoke all on function public.submit_demo_transfer(uuid,numeric) from public,anon;
revoke all on function public.admin_list_demo_transfers() from public,anon;
revoke all on function public.admin_update_demo_transfer(uuid,text,text) from public,anon;
grant execute on function public.submit_demo_transfer(uuid,numeric) to authenticated;
grant execute on function public.admin_list_demo_transfers() to authenticated;
grant execute on function public.admin_update_demo_transfer(uuid,text,text) to authenticated;
