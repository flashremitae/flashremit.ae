with safe_snapshots as (
  select r.id,r.created_at,b.recipient_name,b.country_code::text country_code,
    b.country_name,b.payout_method,b.bank_name,b.bank_account_reference,b.iban,
    b.swift_bic,b.mobile_number,b.city,b.account_type,b.routing_code,b.branch_name,
    (select k.nationality from public.kyc_applications k
      where k.user_id=r.user_id and k.created_at<=r.created_at
      order by k.submitted_at desc nulls last,k.created_at desc limit 1) sender_nationality
  from public.remittance_requests r
  join public.beneficiaries b on b.id=r.beneficiary_id and b.user_id=r.user_id
  where r.invoice_snapshot_at is null and b.updated_at<=r.created_at
)
update public.remittance_requests r set
  sender_nationality_snapshot=s.sender_nationality,
  recipient_name_snapshot=s.recipient_name,
  country_code_snapshot=s.country_code,
  country_name_snapshot=s.country_name,
  payout_method_snapshot=s.payout_method,
  bank_name_snapshot=s.bank_name,
  bank_account_reference_snapshot=s.bank_account_reference,
  iban_snapshot=s.iban,
  swift_bic_snapshot=s.swift_bic,
  mobile_number_snapshot=s.mobile_number,
  city_snapshot=s.city,
  account_type_snapshot=s.account_type,
  routing_code_snapshot=s.routing_code,
  branch_name_snapshot=s.branch_name,
  invoice_snapshot_at=s.created_at
from safe_snapshots s where r.id=s.id;

with safe_snapshots as (
  select d.id,d.created_at,b.country_name,b.bank_account_reference,b.iban,
    b.swift_bic,b.mobile_number,b.city,b.account_type,b.routing_code,b.branch_name,
    (select k.nationality from public.kyc_applications k
      where k.user_id=d.user_id and k.created_at<=d.created_at
      order by k.submitted_at desc nulls last,k.created_at desc limit 1) sender_nationality
  from public.demo_transfer_requests d
  join public.beneficiaries b on b.id=d.beneficiary_id and b.user_id=d.user_id
  where d.invoice_snapshot_at is null and b.updated_at<=d.created_at
)
update public.demo_transfer_requests d set
  sender_nationality_snapshot=s.sender_nationality,
  country_name=s.country_name,
  bank_account_reference_snapshot=s.bank_account_reference,
  iban_snapshot=s.iban,
  swift_bic_snapshot=s.swift_bic,
  mobile_number_snapshot=s.mobile_number,
  city_snapshot=s.city,
  account_type_snapshot=s.account_type,
  routing_code_snapshot=s.routing_code,
  branch_name_snapshot=s.branch_name,
  invoice_snapshot_at=s.created_at
from safe_snapshots s where d.id=s.id;
