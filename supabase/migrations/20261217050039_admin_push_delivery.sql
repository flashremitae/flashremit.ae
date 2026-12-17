create extension if not exists pg_net;

do $$
begin
  if not exists (
    select 1 from vault.decrypted_secrets where name = 'flash_remit_project_url'
  ) then
    perform vault.create_secret(
      'https://wjeuldjicjdtcluwbrfm.supabase.co',
      'flash_remit_project_url',
      'Supabase project URL used by the admin notification trigger'
    );
  end if;

  if not exists (
    select 1 from vault.decrypted_secrets where name = 'admin_push_webhook_secret'
  ) then
    perform vault.create_secret(
      gen_random_uuid()::text || gen_random_uuid()::text,
      'admin_push_webhook_secret',
      'Private shared secret for database-to-admin-push webhook authentication'
    );
  end if;
end
$$;

create or replace function public.verify_admin_push_webhook_secret(p_secret text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from vault.decrypted_secrets s
    where s.name = 'admin_push_webhook_secret'
      and s.decrypted_secret = p_secret
  );
$$;

revoke all on function public.verify_admin_push_webhook_secret(text) from public, anon, authenticated;
grant execute on function public.verify_admin_push_webhook_secret(text) to service_role;

create or replace function public.dispatch_admin_notification_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  project_url text;
  webhook_secret text;
begin
  select decrypted_secret into project_url
  from vault.decrypted_secrets
  where name = 'flash_remit_project_url';

  select decrypted_secret into webhook_secret
  from vault.decrypted_secrets
  where name = 'admin_push_webhook_secret';

  if project_url is null or webhook_secret is null then
    raise warning 'Admin push webhook is not configured; admin notification remains in the inbox.';
    return new;
  end if;

  perform net.http_post(
    url := project_url || '/functions/v1/send-admin-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-admin-push-secret', webhook_secret
    ),
    body := jsonb_build_object('notification_id', new.id),
    timeout_milliseconds := 5000
  );

  return new;
end;
$$;

revoke all on function public.dispatch_admin_notification_push() from public, anon, authenticated;

drop trigger if exists trg_send_admin_push_notification on public.admin_notifications;
create trigger trg_send_admin_push_notification
after insert on public.admin_notifications
for each row execute function public.dispatch_admin_notification_push();
