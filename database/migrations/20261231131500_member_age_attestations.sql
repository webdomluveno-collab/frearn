-- Minimal self-declaration, no date of birth or identity document.
-- Direct clients cannot mutate the gate. Capture exact JSON boolean at
-- signup; accounts without the declaration can sign in and withdraw,
-- but the server requires the attestation before issuing provider URLs.
create table public.member_age_attestations (
  user_id uuid not null references auth.users(id) on delete cascade,
  policy_version text not null check (policy_version = '18-plus-v1'),
  source text not null check (source in ('signup', 'earn_confirmation')),
  confirmed_at timestamptz not null default now(),
  primary key (user_id, policy_version)
);
alter table public.member_age_attestations enable row level security;
revoke all on public.member_age_attestations from public, anon, authenticated, service_role;
grant select, insert on public.member_age_attestations to service_role;

-- Trigger is not a public RPC; it can record the user's explicit
-- self-declaration, not elevate any identity/authentication claims.
create function public.capture_member_age_on_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_user_meta_data -> 'age_confirmed_18_plus' = 'true'::jsonb then
    insert into public.member_age_attestations(user_id, policy_version, source)
      values (new.id, '18-plus-v1', 'signup') on conflict do nothing;
  end if;
  return new;
end $$;
revoke all on function public.capture_member_age_on_signup() from public, anon, authenticated, service_role;
create trigger freearn_capture_member_age_on_signup
  after insert on auth.users
  for each row execute function public.capture_member_age_on_signup();
