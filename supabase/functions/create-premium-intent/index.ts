// ============================================================================
// Edge Function `create-premium-intent` — SCAFFOLD, NON DEPLOYATA.
//
// Crea il PaymentIntent per il Premium e ne restituisce il client secret. È
// l'unico posto che conosce la STRIPE_SECRET_KEY: dal client non si può creare un
// intent, altrimenti chiunque potrebbe deciderne l'importo.
//
// Contratto (allineato a src/lib/payments.ts — cambiarlo qui significa cambiarlo
// anche lì):
//   POST { paymentMethodId: string, amount: number, currency: string }
//   200  { clientSecret: string } | { error: string }   ← errore in italiano, mostrato in sheet
//
// Stato attuale: risponde SEMPRE con `error`. È il comportamento voluto per la
// demo — la PaymentSheet si apre, l'utente preme "Paga", vede il messaggio e non
// viene addebitato nulla. Il seam qui sotto va riempito solo quando esiste un
// account Stripe: non deployare prima, perché è proprio il fallimento di questa
// function a rendere sicura la demo.
//
// Deploy (NON eseguire finché non c'è l'account Stripe):
//   supabase secrets set STRIPE_SECRET_KEY=sk_test_…
//   supabase functions deploy create-premium-intent
// ============================================================================

// `verify_jwt = true` in config.toml ⇒ qui arriva solo un utente autenticato.
Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Metodo non consentito.' }, 405)

  // ------------------------------------------------------------------------
  // SEAM — da riempire al deploy, quando esiste l'account Stripe:
  //
  //  1. Identificare l'utente dal JWT (MAI da un uid nel body: sarebbe falsificabile):
  //       const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  //         global: { headers: { Authorization: req.headers.get('Authorization')! } },
  //       })
  //       const { data: { user } } = await supabase.auth.getUser()
  //
  //  2. Ignorare `amount`/`currency` del body e usare i valori del server:
  //     arrivano dal client, quindi non sono attendibili (un client modificato
  //     comprerebbe il Premium per 1 centesimo). Il body serve solo per il
  //     paymentMethodId; l'importo è 500/EUR deciso qui.
  //
  //  3. Riusare o creare il customer Stripe e salvarlo su profiles.stripe_customer_id.
  //
  //  4. Creare il PaymentIntent (importo del server) con:
  //       confirm: true, payment_method: paymentMethodId,
  //       return_url: 'bvdiary://stripe-redirect',   // 3DS/SCA
  //       metadata: { user_id: user.id },            // il webhook risale al profilo
  //     e restituire `client_secret`.
  //
  //  ⚠️ NON scrivere qui `profiles.plan = 'premium'`: un intent creato non è un
  //  pagamento riuscito (3DS può fallire dopo). Il piano lo attiva solo il webhook.
  // ------------------------------------------------------------------------
  return json({ error: 'Pagamenti non ancora attivi: il Premium arriverà a breve.' }, 200)
})

const cors: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })
}
