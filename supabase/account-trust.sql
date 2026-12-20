-- Account and trust features: public seller card, reports, messages, notifications.
-- Run on the live project after the matching app deploy.

-- Public seller card for a listing. Does not expose email, phone, or wallet fields.
create or replace function public.get_public_seller_card(p_ad_id uuid)
returns table (
  seller_id uuid,
  full_name text,
  member_since timestamptz,
  phone_verified boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    nullif(trim(p.full_name), ''),
    coalesce(p.created_at, a.created_at),
    coalesce(p.phone_verified, false)
  from public.ads a
  join public.profiles p on p.id = a.user_id
  where a.id = p_ad_id
    and (
      a.status = 'active'
      or a.user_id = auth.uid()
      or public.is_admin()
    );
$$;

revoke all on function public.get_public_seller_card(uuid) from public;
grant execute on function public.get_public_seller_card(uuid) to anon, authenticated;

create table if not exists public.ad_reports (
  id uuid primary key default gen_random_uuid(),
  ad_id uuid not null references public.ads (id) on delete cascade,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reason text not null check (reason in ('spam', 'scam', 'wrong_category', 'offensive', 'other')),
  details text,
  created_at timestamptz not null default now(),
  unique (ad_id, reporter_id)
);

create index if not exists ad_reports_ad_id_idx on public.ad_reports (ad_id);

create table if not exists public.message_threads (
  id uuid primary key default gen_random_uuid(),
  ad_id uuid not null references public.ads (id) on delete cascade,
  buyer_id uuid not null references auth.users (id) on delete cascade,
  seller_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ad_id, buyer_id),
  check (buyer_id <> seller_id)
);

create index if not exists message_threads_buyer_idx on public.message_threads (buyer_id, updated_at desc);
create index if not exists message_threads_seller_idx on public.message_threads (seller_id, updated_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.message_threads (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists messages_thread_idx on public.messages (thread_id, created_at);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('message', 'moderation', 'ad_approved', 'ad_rejected')),
  href text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.ad_reports enable row level security;
alter table public.message_threads enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;

grant select, insert on public.ad_reports to authenticated;
grant select, insert, update on public.message_threads to authenticated;
grant select, insert, update on public.messages to authenticated;
grant select, update on public.notifications to authenticated;

drop policy if exists "ad_reports_insert_own" on public.ad_reports;
create policy "ad_reports_insert_own"
  on public.ad_reports for insert
  to authenticated
  with check (
    reporter_id = auth.uid()
    and exists (
      select 1 from public.ads
      where ads.id = ad_id
        and ads.status = 'active'
        and ads.user_id <> auth.uid()
    )
  );

drop policy if exists "ad_reports_select_own_or_admin" on public.ad_reports;
create policy "ad_reports_select_own_or_admin"
  on public.ad_reports for select
  to authenticated
  using (reporter_id = auth.uid() or public.is_admin());

drop policy if exists "message_threads_select_participant" on public.message_threads;
create policy "message_threads_select_participant"
  on public.message_threads for select
  to authenticated
  using (buyer_id = auth.uid() or seller_id = auth.uid());

drop policy if exists "message_threads_insert_buyer" on public.message_threads;
create policy "message_threads_insert_buyer"
  on public.message_threads for insert
  to authenticated
  with check (
    buyer_id = auth.uid()
    and seller_id <> auth.uid()
    and exists (
      select 1 from public.ads
      where ads.id = ad_id
        and ads.user_id = seller_id
        and ads.status = 'active'
        and ads.marked_sold_at is null
    )
  );

drop policy if exists "message_threads_update_participant" on public.message_threads;
create policy "message_threads_update_participant"
  on public.message_threads for update
  to authenticated
  using (buyer_id = auth.uid() or seller_id = auth.uid())
  with check (buyer_id = auth.uid() or seller_id = auth.uid());

drop policy if exists "messages_select_participant" on public.messages;
create policy "messages_select_participant"
  on public.messages for select
  to authenticated
  using (
    exists (
      select 1 from public.message_threads t
      where t.id = thread_id
        and (t.buyer_id = auth.uid() or t.seller_id = auth.uid())
    )
  );

drop policy if exists "messages_insert_participant" on public.messages;
create policy "messages_insert_participant"
  on public.messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.message_threads t
      where t.id = thread_id
        and (t.buyer_id = auth.uid() or t.seller_id = auth.uid())
    )
  );

drop policy if exists "messages_update_recipient" on public.messages;
create policy "messages_update_recipient"
  on public.messages for update
  to authenticated
  using (
    sender_id <> auth.uid()
    and exists (
      select 1 from public.message_threads t
      where t.id = thread_id
        and (t.buyer_id = auth.uid() or t.seller_id = auth.uid())
    )
  )
  with check (
    sender_id <> auth.uid()
    and exists (
      select 1 from public.message_threads t
      where t.id = thread_id
        and (t.buyer_id = auth.uid() or t.seller_id = auth.uid())
    )
  );

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create or replace function public.notify_new_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_thread public.message_threads%rowtype;
  v_recipient uuid;
begin
  select * into v_thread from public.message_threads where id = new.thread_id;
  if not found then
    return new;
  end if;

  update public.message_threads
  set updated_at = now()
  where id = new.thread_id;

  v_recipient := case
    when new.sender_id = v_thread.buyer_id then v_thread.seller_id
    else v_thread.buyer_id
  end;

  insert into public.notifications (user_id, kind, href, payload)
  values (
    v_recipient,
    'message',
    '/messages/' || v_thread.id::text,
    jsonb_build_object('preview', left(new.body, 140), 'ad_id', v_thread.ad_id)
  );

  return new;
end;
$$;

drop trigger if exists messages_notify on public.messages;
create trigger messages_notify
  after insert on public.messages
  for each row
  execute function public.notify_new_message();

create or replace function public.notify_ad_trust_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.moderation_note is distinct from old.moderation_note
     and nullif(trim(coalesce(new.moderation_note, '')), '') is not null then
    insert into public.notifications (user_id, kind, href, payload)
    values (
      new.user_id,
      'moderation',
      '/my-ads',
      jsonb_build_object('ad_id', new.id, 'title', new.title)
    );
  end if;

  if old.status = 'pending' and new.status = 'active' then
    insert into public.notifications (user_id, kind, href, payload)
    values (
      new.user_id,
      'ad_approved',
      '/product/' || new.id::text,
      jsonb_build_object('ad_id', new.id, 'title', new.title)
    );
  end if;

  if old.status = 'pending' and new.status = 'banned' then
    insert into public.notifications (user_id, kind, href, payload)
    values (
      new.user_id,
      'ad_rejected',
      '/my-ads',
      jsonb_build_object('ad_id', new.id, 'title', new.title)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists ads_notify_trust_events on public.ads;
create trigger ads_notify_trust_events
  after update on public.ads
  for each row
  execute function public.notify_ad_trust_events();

notify pgrst, 'reload schema';
