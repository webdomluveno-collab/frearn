begin;

-- A quick entry is encrypted stock held out of all assignment/funding paths.
alter table weekly_rewards.keys
  add column intake_pending boolean not null default false,
  add constraint quick_intake_unallocated check (
    not intake_pending or (
      status = 'disabled' and period_id is null and entry_id is null and slot is null
    )
  );

-- This follows the private rewards API boundary: only the server's service_role
-- may execute it; the Next route independently verifies the admin session.
create function public.weekly_rewards_quick_stock(
  p_actor uuid, p_fingerprint text default null, p_encrypted text default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  stored_id uuid;
begin
  if p_actor is null or (p_fingerprint is null) <> (p_encrypted is null) then
    raise exception 'invalid_request';
  end if;
  if p_fingerprint is not null then
    if p_fingerprint !~ '^[0-9a-f]{64}$' or
      p_encrypted !~ '^v1\.[A-Za-z0-9+/=]+\.[A-Za-z0-9+/=]+\.[A-Za-z0-9+/=]+$'
      or length(p_encrypted) > 160 then
      raise exception 'invalid_request';
    end if;
    insert into weekly_rewards.keys
      (fingerprint, encrypted_key, title, region, instructions, cost_cents,
       source, batch, status, intake_pending)
    values (p_fingerprint, p_encrypted, 'Steam key awaiting review', 'ZZ',
      'Activate the key in Steam.', 0, 'Unreviewed', 'Quick entry', 'disabled', true)
    on conflict (fingerprint) do nothing
    returning id into stored_id;
    if stored_id is null then raise exception 'duplicate_keys'; end if;
    insert into weekly_rewards.audit (actor, action, object_id)
      values (p_actor::text, 'admin_quick_store', stored_id::text);
  end if;

  return (
    select jsonb_build_object(
      'stored', count(*),
      'issued', count(a.key_id),
      'remaining', count(*) filter (
        where a.key_id is null and (k.intake_pending or k.status in ('available','reserved'))
      ),
      'pending', count(*) filter (where k.intake_pending),
      'excluded', count(*) filter (
        where a.key_id is null and not k.intake_pending and k.status in ('disabled','quarantined')
      )
    )
    from weekly_rewards.keys k
    left join weekly_rewards.allocations a on a.key_id = k.id
  );
end;
$$;
revoke all on function public.weekly_rewards_quick_stock(uuid,text,text) from public, anon, authenticated;
grant execute on function public.weekly_rewards_quick_stock(uuid,text,text) to service_role;

commit;
