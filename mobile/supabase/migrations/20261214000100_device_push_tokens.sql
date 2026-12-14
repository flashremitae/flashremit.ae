create table if not exists public.device_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expo_push_token text not null unique,
  platform text not null check (platform in ('android','ios')),
  device_name text,
  enabled boolean not null default true,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists device_push_tokens_user_enabled_idx
  on public.device_push_tokens(user_id, enabled);

alter table public.device_push_tokens enable row level security;

create policy "Users can read their own push devices"
  on public.device_push_tokens for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can register their own push devices"
  on public.device_push_tokens for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own push devices"
  on public.device_push_tokens for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own push devices"
  on public.device_push_tokens for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.device_push_tokens to authenticated;
revoke all on public.device_push_tokens from anon;
