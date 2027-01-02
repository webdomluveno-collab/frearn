-- Attribution-only foundation. No migration or function in this file can credit money.
-- Both application configuration and this owner-controlled gate must remain OFF
-- until the referral program's terms, providers and settlement controls are approved.
create table public.referral_program_settings (
  singleton boolean primary key default true check (singleton),
  attribution_enabled boolean not null default false
);
insert into public.referral_program_settings(singleton, attribution_enabled)
values (true, false);

create table public.referral_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  -- Random v4 UUID with the separators removed, not derived from user identity.
  code text not null unique default pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '')
    check (pg_catalog.length(code) = 32 and code ~ '^[0-9a-f]{32}$'),
  created_at timestamptz not null default now()
);

-- Only an auth.users INSERT can create an attribution. No retroactive claims,
-- reassignment, self-invites or second inviter. No reward amount lives here.
create table public.referral_attributions (
  referred_user_id uuid primary key references auth.users(id) on delete cascade,
  inviter_user_id uuid not null references auth.users(id) on delete cascade,
  attributed_at timestamptz not null default now(),
  check (referred_user_id <> inviter_user_id)
);
create index referral_attributions_inviter_idx on public.referral_attributions(inviter_user_id);

alter table public.referral_program_settings enable row level security;
alter table public.referral_codes enable row level security;
alter table public.referral_attributions enable row level security;
revoke all on public.referral_program_settings, public.referral_codes, public.referral_attributions
  from public, anon, authenticated, service_role;
grant select on public.referral_program_settings, public.referral_codes, public.referral_attributions to service_role;
grant insert (user_id) on public.referral_codes to service_role;

-- Called exclusively through the authenticated app's trusted service-role client.
-- SQL gate also blocks invocation while stopped. Repeated/concurrent calls are stable.
create function public.get_or_create_referral_code(p_user_id uuid) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  result text;
begin
  if not exists (
    select 1 from public.referral_program_settings
    where singleton and attribution_enabled
  ) then
    return null;
  end if;
  insert into public.referral_codes(user_id) values (p_user_id)
    on conflict (user_id) do nothing;
  select code into result from public.referral_codes where user_id = p_user_id;
  return result;
end $$;
revoke all on function public.get_or_create_referral_code(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_or_create_referral_code(uuid) to service_role;

-- The only definer function is an internal auth INSERT trigger, outside the
-- Data API schema. Signup metadata is an untrusted invite hint, not authorization.
create schema if not exists referral_private;
revoke all on schema referral_private from public, anon, authenticated, service_role;

create function referral_private.capture_referral_on_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  invite_code text;
  inviter uuid;
begin
  if not exists (
    select 1 from public.referral_program_settings
    where singleton and attribution_enabled
  ) then
    return new;
  end if;
  if pg_catalog.jsonb_typeof(new.raw_user_meta_data -> 'referral_code') is distinct from 'string' then
    return new;
  end if;
  invite_code := new.raw_user_meta_data ->> 'referral_code';
  if pg_catalog.length(invite_code) <> 32 or invite_code !~ '^[0-9a-f]{32}$' then
    return new;
  end if;
  -- Invite token is looked up against trusted persisted codes, not a supplied
  -- UUID. Deletion of either account cascades to these attribution records.
  select user_id into inviter from public.referral_codes where code = invite_code;
  if inviter is not null and inviter <> new.id then
    insert into public.referral_attributions(referred_user_id, inviter_user_id)
      values(new.id, inviter)
      on conflict (referred_user_id) do nothing;
  end if;
  return new;
end $$;
revoke all on function referral_private.capture_referral_on_signup() from public, anon, authenticated, service_role;
create trigger freearn_capture_referral_on_signup
  after insert on auth.users
  for each row execute function referral_private.capture_referral_on_signup();
