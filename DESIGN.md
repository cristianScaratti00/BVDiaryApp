# Pagamento Premium con Stripe — design

Stato: **client completo** (ruolo 2 fatto). Il seam è riempito: `usePremiumCheckout`
apre davvero la PaymentSheet. Resta da provare sul campo (ruolo 3) e da riempire le
due Edge Function (ruolo 4, solo quando esiste l'account Stripe). Questo documento
registra le decisioni e dice a ciascun ruolo successivo cosa costruire.

L'obiettivo dichiarato è una **demo**: la PaymentSheet si apre, mostra i wallet,
l'utente preme "Paga" e il flusso si ferma con un messaggio pulito. Nessun
addebito, nessun account Stripe di produzione.

---

## 1. Da dove si parte

L'app aveva già tutto il modello Premium tranne il pagamento: `profiles.plan` su
Supabase, gli entitlement in `src/lib/limits.ts`, il gating in
`src/lib/permissions.ts`, la paywall in `UpgradeSheet.tsx`, `refreshSession()` in
`useAuth.tsx`. Mancava solo l'ultimo miglio: due stub `Alert` identici, in
`profilo.tsx` e in `useAppActions.tsx`.

Quei due stub ora non esistono più: entrambi passano da `usePremiumCheckout()`.

## 2. Confini dei moduli

```
profilo.tsx ─┐
             ├─→ usePremiumCheckout()  ─→ lib/payments.ts ─→ Edge Function ─→ Stripe
useAppActions ┘   (init/present sheet)     (config+contratto)  create-premium-intent
   (UpgradeSheet)         │
                          └─→ refreshSession()   ←── il piano lo scrive il webhook
                              (useAuth)               (stripe-webhook), non il client
```

Regole che tengono in piedi il disegno:

- **`lib/payments.ts` non conosce React**; **`usePremiumCheckout` non conosce la
  UI**; **le schermate non conoscono Stripe** — vedono solo `startCheckout()` e
  `busy`. Riempire il seam non tocca nessun call-site — previsione **verificata**:
  il ruolo 2 ha riempito il seam senza modificare né `profilo.tsx` né
  `useAppActions.tsx`. `@stripe/stripe-react-native` è importato in esattamente due
  file: `usePremiumCheckout.tsx` e `(app)/_layout.tsx` (che monta il provider).
- **`payments.ts` è l'unica fonte del prezzo.** Prima `€5` / `/mese` erano
  scritti a mano in `profilo.tsx` e `UpgradeSheet.tsx`; ora entrambi importano le
  costanti. L'importo per Stripe (`PREMIUM_AMOUNT_CENTS`) vive accanto
  all'etichetta, così non possono divergere.
- **Il gating resta fuori.** `limits.ts` / `permissions.ts` decidono *cosa*
  sblocca il Premium; `payments.ts` si occupa solo di *comprarlo*.
- **Chi vende il Premium non decide se è attivo.** Il client non scrive mai
  `plan`: paga, poi rilegge il profilo.

## 3. Le tre modalità

Dedotte dal prefisso di `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`paymentsMode()`):

| Modalità | Condizione | Comportamento |
|---|---|---|
| `mock` | nessuna key | Alert italiano, non si tocca Stripe |
| `test` | `pk_test_…` | PaymentSheet reale → "Paga" → errore pulito, nessun addebito |
| `live` | `pk_live_…` | flusso completo (richiede le Edge Function deployate) |

Perché tre e non due: senza key la modalità `mock` corto-circuita **prima** di
qualunque chiamata a Stripe, così **l'app resta avviabile e usabile senza account
Stripe** — che è la condizione di oggi. Non è un ripiego: è la ragione per cui
questo scheletro può essere committato senza bloccare nessuno.

## 4. Decisioni chiave

### 4.1 Tre correzioni al piano (verificate sul sorgente, non a memoria)

Verificato leggendo `@stripe/stripe-react-native@0.64.0` — il pin di Expo SDK 57,
confermato da `expo@57.0.4/bundledNativeModules.json` (`"0.64.0"`, e
`react-native-webview: "13.16.1"`).

1. **`StripeProvider` non è un context provider.** Il sorgente
   (`lib/commonjs/components/StripeProvider.js`) restituisce un `<Fragment>` e
   lancia un `useEffect` che chiama `initStripe(...)`. `useStripe.js` importa solo
   `react` (per `useCallback`) e `../functions`: **zero `createContext` /
   `useContext`**. Conseguenze, contro quanto ipotizzato nel piano:
   - `useStripe()` **non può lanciare** per provider mancante: non c'è contesto.
   - **L'ordine** di `StripeProvider` rispetto ad `AppActionsProvider` **è
     irrilevante** per il contesto. Conta il **tempo**: `initStripe` è un effetto
     imperativo sul modulo nativo e deve essere partito prima della prima
     `initPaymentSheet`. Montarlo in cima a `(app)/_layout.tsx` lo garantisce
     comunque, ed è dove va messo.
   - L'effetto inizia con `if (!publishableKey) { return }` → **senza key
     `StripeProvider` non valida nulla e non lancia: fa no-op in silenzio.** Si
     può quindi montare incondizionatamente; è il flag, non l'albero dei
     provider, a gestire la modalità `mock`.

2. **L'oggetto d'errore ha campi obbligatori.**
   `IntentCreationError = StripeError<'Failed'>`, e in `StripeError<T>` `code` e
   `message` sono **obbligatori** — solo `localizedMessage` è opzionale (ed è
   l'unico che la sheet mostra). Lo snippet del piano
   (`intentCreationCallback({ error: { localizedMessage } })`) **non
   compilerebbe**. Forma corretta:
   `{ error: { code: 'Failed', message: msg, localizedMessage: msg } }`.

3. **`confirmHandler` dà un PaymentMethod, non un ConfirmationToken.** La firma è
   `(paymentMethod: PaymentMethod.Result, shouldSavePaymentMethod: boolean, intentCreationCallback) => void`
   → si usa `paymentMethod.id` (`pm_…`). Il flusso a confirmation token è un
   handler **diverso** (`confirmationTokenConfirmHandler`), e i due si escludono a
   vicenda. Il piano parlava di `createPremiumIntent(confirmationTokenId)`: qui il
   parametro è `paymentMethodId`, coerente con `confirmHandler`.

### 4.2 Pagamento singolo, non abbonamento

`mode: { amount: 500, currencyCode: 'EUR' }` — un pagamento una tantum, come
concordato. La ricorrenza vera richiederebbe `PaymentRequestType.Recurring`, un
`managementUrl` e un customer portal: fuori scope. Le colonne
`stripe_subscription_id` / `subscription_status` esistono già a schema per quando
servirà, ma nel flusso demo restano `null`.

### 4.3 Aprire la sheet non addebita

`initPaymentSheet` con `intentConfiguration` **non richiede un client secret**: il
`confirmHandler` è invocato **solo** quando l'utente preme "Paga". È questo che
rende possibile la demo senza server. Finché `create-premium-intent` non è
deployata, `createPremiumIntent()` ritorna errore, la sheet lo mostra e non crea
nessun PaymentIntent. **È il comportamento voluto, non un bug.**

### 4.4 Fail-closed, al contrario di `check-name`

`createPremiumIntent` imita il pattern `functions.invoke` di `auth.ts:67` ma ne
**inverte la politica**: `check-name` è fail-**open** (rete assente → si procede
con la registrazione), qui è fail-**closed** (rete assente → errore). Un errore di
rete non deve mai diventare un "pagato".

### 4.5 La UpgradeSheet si chiude prima del checkout

Su iOS una view controller nativa non si presenta finché una `Modal` RN occupa il
contesto di presentazione: `onUpgrade` fa `setUpgrade(null)` **prima** di
`startCheckout()`. Per lo stesso motivo la `UpgradeSheet` **non ha** una prop
`busy`: non è mai visibile mentre il pagamento è in corso (`profilo.tsx`, che non
è una modale, il suo `busy` ce l'ha).

### 4.6 Sicurezza — chi può dire "sei Premium"

- **Solo il webhook** scrive `profiles.plan`. Né il client né
  `create-premium-intent`: un intent creato non è un pagamento riuscito (3DS può
  fallire dopo).
- **`create-premium-intent` ignora `amount`/`currency` del body.** Arrivano dal
  client, quindi non sono attendibili: l'importo lo decide il server. Il body
  serve solo per il `paymentMethodId`. (Sono nel contratto perché il client
  dichiari cosa *crede* di pagare, non perché il server ci si fidi.)
- **L'utente si ricava dal JWT**, mai da un uid nel body.
- **`verify_jwt = false` solo per il webhook** (Stripe non ha un JWT Supabase:
  con la verifica attiva ogni evento sarebbe 401). In cambio la firma
  `Stripe-Signature` va verificata sul corpo **grezzo** — senza, l'endpoint è
  pubblico e chiunque si regala il Premium con una POST.
- **`STRIPE_SECRET_KEY` mai in `.env`**: tutto ciò che ha prefisso
  `EXPO_PUBLIC_` finisce nel bundle. Va nei secret delle Edge Function.

### 4.7 `tsconfig.json` esclude `supabase/functions`

`include` era `**/*.ts`, quindi `tsc` avrebbe tirato dentro le Edge Function
(Deno: `Deno.serve`, import `npm:`/URL) e sarebbe fallito. Sono escluse: girano su
un runtime diverso e non fanno parte del bundle dell'app.

## 5. Contratti

**Client → schermate** (`usePremiumCheckout`, definitivo):

```ts
interface PremiumCheckout {
  startCheckout: () => Promise<void>  // non lancia mai
  busy: boolean
}
```

**Client → server** (`create-premium-intent`, allineato a `payments.ts`):

```
POST { paymentMethodId: string, amount: number, currency: string }
200  { clientSecret: string } | { error: string }   // error già in italiano, mostrato in sheet
```

## 6. Cosa costruisce ogni ruolo

### Ruolo 2 — client Stripe ✅ FATTO

Installato (`expo install`, versioni **esattamente** sul pin di SDK 57:
`@stripe/stripe-react-native@0.64.0`, `react-native-webview@13.16.1`), plugin in
`app.json` in forma array con le props, `prebuild -p ios` eseguito e churn
committato, `StripeProvider` in cima a `(app)/_layout.tsx`, seam riempito.

Le tre correzioni di §4.1 sono state **ri-verificate sul pacchetto installato** e
sono tutte confermate. In più, controprova sul punto 2: rimettendo lo snippet
originale del piano (`{ error: { localizedMessage } }`) `tsc` fallisce davvero con
`TS2739 … missing … code, message` → il tipo è stringente come descritto.

**Claim 1 rafforzato**: `useStripe.js` non contiene né `createContext`, né
`useContext`, né alcun `throw` — è solo un wrapper di `useCallback`. Quindi
chiamare `useStripe()` in modalità `mock` (initStripe mai partito) **non può far
crashare** la schermata Profilo. È la garanzia che regge la verifica #4.

#### ⚠️ Trappola per il ruolo 3: `pod install` e la locale

`npx expo prebuild -p ios` **fallisce** su questo checkout con:

```
Unicode Normalization not appropriate for ASCII-8BIT (Encoding::CompatibilityError)
```

Non è un problema di Stripe: è CocoaPods che non digerisce il path del worktree
(spazi + `Application Support`) quando la locale non è UTF-8. Peggio, il tentativo
fallito **cancella** `Podfile.lock`, la `xcworkspace` e `PrivacyInfo.xcprivacy`.

Rimedio — esportare la locale prima di qualunque comando che tocchi i pod:

```sh
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
```

Vale anche per `npx expo run:ios` (verifica #5), che invoca `pod install`.
Se i tre file risultano cancellati, non ripristinarli a mano: basta rilanciare
`pod install` in `ios/` con la locale giusta.

#### Perché `android/` non è committata

Il prebuild è stato limitato a `-p ios`: nel repo **solo `ios/` è versionata**
(23 file), `android/` non è mai esistita. Generarla ora avrebbe aggiunto centinaia
di file non richiesti. Non serve: `expo run:android` la rigenera al volo dalla CNG,
e il plugin scrive lì la meta-data `com.google.android.gms.wallet.api.enabled`
(`enableGooglePay: true`) al momento del prebuild implicito. Google Pay (verifica
#6) resta quindi testabile senza altro lavoro.

#### `RCTNewArchEnabled` sparito da Info.plist — non è una regressione

Il prebuild ha riscritto `Info.plist` (rientro a 2 spazi invece dei tab) e ne ha
**tolto `RCTNewArchEnabled`**. È voluto: in RN 0.86 `RCTIsNewArchEnabled()`
(`React/Base/RCTUtils.mm`) è `return YES;` **hardcoded** e non legge più la chiave,
e nessun template di SDK 57 la emette. La new arch resta attiva — `Podfile.lock`
infatti risolve `stripe-react-native/NewArch (= 0.64.0)`.

### Ruolo 3 — verifica sul campo

Vedi §7. In sintesi: `mock` senza key (nessun crash all'avvio), `test` con
`pk_test` su **dev build** (non Expo Go), Google Pay su Android, e la
non-regressione dei gate Premium esistenti.

### Ruolo 4 — server (solo quando esiste l'account Stripe)

Applicare `supabase/migrations/20260715120000_stripe_columns.sql` e riempire i due
seam in `supabase/functions/`. **Non deployare prima**: il fallimento di
`create-premium-intent` è ciò che rende sicura la demo.

## 7. Verifica

| # | Cosa | Come | Stato |
|---|---|---|---|
| 1 | Type check | `npx tsc --noEmit` | ✅ pulito, col seam riempito |
| 2 | Il bundle si costruisce | `npx expo export --platform ios` | ✅ ok (5.2MB hbc) |
| 3 | Nessuno stub residuo | assente dal bundle in utf8 e utf-16 | ✅ |
| 3b | Il client Stripe è **nel** bundle | `pp_partner_JBN7LkABco2yUu` (StripeProvider), `merchant.com.…`, `create-premium-intent` presenti nell'hbc | ✅ ruolo 2 |
| 3c | Coerenza merchant id / scheme | `payments.ts` ↔ `app.json` ↔ entitlements ↔ `CFBundleURLSchemes` | ✅ ruolo 2 |
| 4 | Modalità `mock` | `npx expo start` → Profilo → "Passa a Premium" → Alert, nessun crash | ⬜ ruolo 3 |
| 5 | Modalità `test` | dev build + `pk_test` → la sheet si apre → `4242…` → "Paga" → errore pulito; Dashboard Stripe: **zero** intent | ⬜ ruolo 3 |
| 6 | Google Pay | `npx expo run:android` → bottone Google Pay (`testEnv: true`) | ⬜ ruolo 3 |
| 7 | Non-regressione | i gate esistenti (diario, filtri, story, foto) reggono; un `base` vede ancora la UpgradeSheet | ⬜ ruolo 3 |

Sui punti 3b/3c: `STRIPE_RETURN_URL` **non** si trova nel bundle come stringa
intera, e non è un errore — `` `${STRIPE_URL_SCHEME}://stripe-redirect` `` è un
template literal concatenato a runtime. Nell'hbc ci sono i due pezzi separati
(`bvdiary` e `://stripe-redirect`). Chi ripete la verifica non si allarmi.

Il punto 4 è il più importante: è l'unica cosa che la sola documentazione non
poteva confermare, ed è la ragione per cui il flag corto-circuita prima di toccare
Stripe.

> Nota di metodo: il bundle Hermes salva in **UTF-16** le stringhe con caratteri
> non ASCII (`arriverà`, `—`), quindi `strings`/`grep` danno **falsi negativi**.
> Il punto 3 è stato verificato in entrambe le codifiche.

## 8. Aperto / da verificare

- **RLS su `profiles`** — non verificabile da qui: il repo non conteneva una
  cartella `supabase/` e lo schema vive solo sul progetto remoto. Prima di
  deployare, **controllare che nessuna policy `UPDATE` lasci al client
  `plan` / `subscription_status` / `stripe_customer_id`**. Indizio incoraggiante:
  l'avatar passa da una RPC (`set_avatar`) e i limiti da un trigger
  (`enforce_plan_limits`), quindi la tabella sembra già chiusa in scrittura — ma
  va confermato, non dato per buono.
- **I tipi sono avanti di uno step rispetto al DB**: `database.types.ts` (scritto
  a mano, non generato) dichiara le colonne Stripe prima che la migration sia
  applicata. Nessun codice le legge, quindi non si rompe nulla.
- **Apple Pay non comparirà** finché non ci sono Apple Developer Program, merchant
  ID, certificato (il CSR si scarica dalla Dashboard Stripe) e un **device
  reale**. Non è un bug.
- **Compliance App Store 3.1.1**: il Premium è contenuto digitale, quindi Apple
  impone StoreKit/IAP. Questa integrazione va bene per demo e per Android, ma su
  iOS **rischia il rifiuto alla review**. La strada per pubblicare è StoreKit su
  iOS + Stripe su Android/web. Fuori scope, già tracciato come task separato.
