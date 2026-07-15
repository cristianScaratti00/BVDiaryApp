-- ============================================================================
-- Colonne Stripe su public.profiles — stato dell'abbonamento Premium.
--
-- ⚠️ NON ANCORA APPLICATA. src/lib/database.types.ts (scritto a mano) le dichiara
-- già: finché questa migration non gira, i tipi descrivono uno schema che il DB
-- non ha. Nessun codice client le legge, quindi non si rompe nulla.
--
-- ⚠️ Queste colonne sono di proprietà del SERVER: le scrive solo la Edge Function
-- `stripe-webhook`, che usa la service role key e bypassa la RLS. Nessuna policy
-- deve permettere al client di scriverle — chi può scrivere `subscription_status`
-- o `plan` si auto-assegna il Premium gratis.
--
-- ⚠️ DA CONTROLLARE PRIMA DI APPLICARLA: che nessuna policy UPDATE su
-- public.profiles lasci al client `plan` / `subscription_status` /
-- `stripe_customer_id`. Lo schema vive solo sul progetto remoto, quindi da qui
-- non è verificabile. Indizio incoraggiante ma non una prova: l'avatar passa da
-- una RPC (`set_avatar`) e i limiti da un trigger (`enforce_plan_limits`),
-- quindi la tabella sembra già chiusa in scrittura.
-- ============================================================================

alter table public.profiles
  add column if not exists stripe_customer_id     text,
  add column if not exists stripe_subscription_id text,
  add column if not exists subscription_status    text,
  add column if not exists current_period_end     timestamptz;

-- Il webhook riceve un customer id e deve risalire al profilo: un customer Stripe
-- appartiene a un solo profilo. Indice parziale — i profili senza customer sono
-- tanti e `null` non collide comunque in un unique index.
create unique index if not exists profiles_stripe_customer_id_key
  on public.profiles (stripe_customer_id)
  where stripe_customer_id is not null;

create index if not exists profiles_stripe_subscription_id_idx
  on public.profiles (stripe_subscription_id)
  where stripe_subscription_id is not null;

-- Stati ammessi = quelli di una subscription Stripe. `null` = nessun abbonamento
-- (ed è il caso del flusso demo, che fa un pagamento singolo e non crea subscription).
alter table public.profiles
  drop constraint if exists profiles_subscription_status_check;

alter table public.profiles
  add constraint profiles_subscription_status_check
  check (
    subscription_status is null
    or subscription_status in (
      'trialing', 'active', 'past_due', 'canceled',
      'incomplete', 'incomplete_expired', 'unpaid', 'paused'
    )
  );

comment on column public.profiles.stripe_customer_id is
  'Customer Stripe (cus_…). Scritto solo dal webhook, mai dal client.';
comment on column public.profiles.stripe_subscription_id is
  'Subscription Stripe (sub_…). Resta null nel flusso demo a pagamento singolo.';
comment on column public.profiles.subscription_status is
  'Stato Stripe della subscription: active/trialing ⇒ profiles.plan = premium.';
comment on column public.profiles.current_period_end is
  'Fine del periodo pagato. Scaduta, il webhook riporta profiles.plan a base.';
