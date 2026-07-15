// ============================================================================
// Edge Function `stripe-webhook` — SCAFFOLD, NON DEPLOYATA.
//
// È l'UNICO punto autorizzato a scrivere `profiles.plan`. Il client non può
// dichiararsi Premium da solo, e nemmeno `create-premium-intent` lo fa: solo un
// evento firmato da Stripe attiva il piano.
//
// `verify_jwt = false` in config.toml: Stripe non ha un JWT Supabase, con la
// verifica attiva ogni evento tornerebbe 401. L'autenticità si controlla invece
// con la firma `Stripe-Signature` — senza quella verifica questo endpoint sarebbe
// pubblico e chiunque potrebbe regalarsi il Premium con una POST.
//
// Deploy (NON eseguire finché non c'è l'account Stripe):
//   supabase secrets set STRIPE_SECRET_KEY=sk_test_… STRIPE_WEBHOOK_SECRET=whsec_…
//   supabase functions deploy stripe-webhook --no-verify-jwt
// ============================================================================

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return new Response('Metodo non consentito.', { status: 405 })

  // ------------------------------------------------------------------------
  // SEAM — da riempire al deploy, quando esiste l'account Stripe:
  //
  //  1. Verificare la firma PRIMA di leggere il payload:
  //       const sig = req.headers.get('Stripe-Signature')
  //       const raw = await req.text()   // il corpo GREZZO: un JSON.parse+stringify
  //                                      // altera i byte e invalida la firma
  //       const event = await stripe.webhooks.constructEventAsync(
  //         raw, sig!, Deno.env.get('STRIPE_WEBHOOK_SECRET')!,
  //       )   // firma non valida ⇒ 400, senza toccare il DB
  //
  //  2. Gestire gli eventi che cambiano il piano:
  //       - payment_intent.succeeded              → plan = 'premium' (flusso demo, pagamento singolo)
  //       - customer.subscription.created/updated → plan = active|trialing ? 'premium' : 'base',
  //                                                 subscription_status, current_period_end
  //       - customer.subscription.deleted         → plan = 'base'
  //     Risalire al profilo da `metadata.user_id` (lo mette create-premium-intent)
  //     o da `stripe_customer_id`.
  //
  //  3. Scrivere con la SERVICE ROLE key (bypassa la RLS: nessun utente ha il
  //     permesso di scrivere queste colonne — è il punto).
  //
  //  4. Rispondere 2xx in fretta: Stripe ritenta se va in timeout. Gli eventi
  //     possono arrivare doppi o fuori ordine ⇒ la gestione dev'essere idempotente
  //     (riapplicare lo stesso evento due volte deve dare lo stesso risultato).
  //
  //  NB: l'app non fa polling. Dopo il pagamento il client chiama refreshSession()
  //  e rilegge profiles: se il webhook non ha ancora scritto, l'utente resta base
  //  fino al refresh successivo (AppState 'active' lo ritenta — useAuth.tsx).
  // ------------------------------------------------------------------------
  return new Response('Webhook non ancora configurato.', { status: 501 })
})
