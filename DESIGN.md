# Pagamento Premium con Stripe — design

Stato: **client completo, mai eseguito.** Il seam è riempito (ruolo 2):
`usePremiumCheckout` apre davvero la PaymentSheet. Il ruolo 3 ha verificato quel
che si verifica staticamente e ha corretto un bug nel passaggio UpgradeSheet →
checkout (§4.5), ma **la prova sul campo resta da fare: senza un `.env` Supabase
l'app non parte, quindi nessuno ha ancora visto la sheet aprirsi** (§7.1).
Restano poi le due Edge Function (ruolo 4, solo quando esiste l'account Stripe).
Questo documento registra le decisioni e dice a ciascun ruolo successivo cosa
costruire.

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

### 4.5 La UpgradeSheet si chiude prima del checkout — e il checkout la aspetta

Su iOS una view controller nativa non si presenta finché una `Modal` RN occupa il
contesto di presentazione: `onUpgrade` fa `setUpgrade(null)` **prima** di
`startCheckout()`. Per lo stesso motivo la `UpgradeSheet` **non ha** una prop
`busy`: non è mai visibile mentre il pagamento è in corso (`profilo.tsx`, che non
è una modale, il suo `busy` ce l'ha).

**Correzione del ruolo 3 — chiudere prima non bastava.** `setUpgrade(null)` non
smonta la `Modal` all'istante: React batcha lo stato dentro gli event handler,
quindi lo `startCheckout()` che seguiva sulla stessa riga partiva con la Modal
**ancora presentata**. Conseguenze asimmetriche fra le modalità:

- in `test`/`live` il problema era **mascherato**: `await initPaymentSheet(...)`
  costa un round-trip di rete, e nel frattempo la Modal sparisce;
- in `mock` — la modalità di **default della demo**, quella senza key —
  `Alert.alert` è invocato **sincronicamente**, quindi veniva presentato dalla
  view controller della Modal e smontato insieme a lei: **il tap su "Passa a
  Premium" restava senza risposta.**

Il fix rimanda l'avvio di `NATIVE_HANDOFF_MS` (`useAppActions.tsx`). Il precedente
è nel codice stesso: `doDeleteTorneo` mostra un Alert e chiude la modale **solo
dentro** la callback dell'Alert — in tutto il repo il flusso Premium era l'unico
punto che chiudeva una modale e presentava UI nativa nello stesso tick.

Perché non `onDismiss` della `Modal`, che sarebbe il segnale esatto: (a) è
**iOS-only**, quindi su Android il checkout non partirebbe mai — una regressione;
(b) `Modal.js` rimuove la subscription in `componentWillUnmount`
(`node_modules/react-native/Libraries/Modal/Modal.js:258`) e il commento a riga 58
dice esplicitamente *"the view will be destroyed before the callback is fired"* —
con la Modal smontata da `{upgrade && …}` l'evento non arriverebbe comunque.
Usarlo richiederebbe di tenere la Modal montata e pilotare `visible`, cioè
rifattorizzare `Sheet.tsx` — che è condivisa da **tutti** i modali dell'app.
Sproporzionato rispetto al raggio del problema.

Perché non `setTimeout(…, 0)`: lo smontaggio della Modal e la chiamata
Alert/PaymentSheet viaggiano su **code native diverse**, quindi rimandare al tick
successivo non garantisce l'ordine fra le due.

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

### Ruolo 3 — verifica sul campo ⚠️ PARZIALE

**Le verifiche a runtime (4, 5, 6) NON sono state fatte: sono bloccate a monte
dall'assenza di un `.env` con le credenziali Supabase — vedi §7.1.** Chi eredita
non dia per verificato il comportamento della PaymentSheet sul dispositivo:
nessuno l'ha ancora vista aprirsi.

Fatto invece:

- **Verifiche statiche**: `tsc --noEmit` pulito, export del bundle iOS ok,
  nessuno stub residuo, `limits.ts`/`permissions.ts` mai toccati dai commit
  Stripe (verifica 7), lint invariato (27 = 27).
- **Un bug trovato e corretto** nel percorso UpgradeSheet → checkout: la modale
  veniva chiusa e il checkout avviato **nello stesso tick**, e in modalità `mock`
  l'Alert veniva smontato insieme alla sheet → tap senza risposta. Vedi §4.5.
  Corretto in `useAppActions.tsx`; il fix è ragionato sul sorgente, **non
  osservato a runtime** (§7.1).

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
| 4 | Modalità `mock` | `npx expo start` → Profilo → "Passa a Premium" → Alert, nessun crash | 🚧 **bloccata** — vedi §7.1 |
| 5 | Modalità `test` | dev build + `pk_test` → la sheet si apre → `4242…` → "Paga" → errore pulito; Dashboard Stripe: **zero** intent | 🚧 **bloccata** — serve la `pk_test` |
| 6 | Google Pay | `npx expo run:android` → bottone Google Pay (`testEnv: true`) | 🚧 **bloccata** — serve la `pk_test` |
| 7 | Non-regressione | i gate esistenti (diario, filtri, story, foto) reggono; un `base` vede ancora la UpgradeSheet | 🟡 statica — `limits.ts`/`permissions.ts` **non toccati** da nessun commit Stripe (`git diff HEAD~3 -- …` vuoto); il gating non è mai stato sul percorso del pagamento |
| 8 | Lint invariato | `npx expo lint`: **27 findings prima, 27 dopo** il fix del ruolo 3 (tutti preesistenti, `diario.tsx` + l'effect `diaryError`) | ✅ ruolo 3 |
| 9 | Il bundle regge il fix | `npx expo export --platform ios` dopo la modifica | ✅ 5.2MB hbc |

### 7.1 Perché le verifiche a runtime sono bloccate (ruolo 3)

**Non ho potuto eseguire l'app, e nessuna delle tre verifiche a runtime è stata
fatta.** Il motivo non è Stripe:

> `src/lib/supabase.ts:17` fa `throw` a **import time** se mancano
> `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Nel repo esiste
> solo `.env.example`: **non c'è `.env`**, e le credenziali del progetto Supabase
> non sono nel worktree. Senza, l'app non arriva nemmeno al primo render — e
> `payments.ts` importa `supabase`, quindi il modulo dei pagamenti cade con lei.

Anche con un `.env` fittizio l'app si avvia ma si ferma al **login**: Profilo e
UpgradeSheet vivono dentro il gruppo `(app)`, cioè dietro una sessione valida. Non
esiste un bypass di sviluppo. Le verifiche 4–6 richiedono quindi, **nell'ordine**:

1. un `.env` con le credenziali Supabase reali **+ un account di test per il login**
   → sblocca la verifica 4 (`mock`);
2. una `pk_test_…` dalla Dashboard Stripe → sblocca la 5;
3. un dev build Android (`expo run:android`) → sblocca la 6.

Per l'export ho usato credenziali fittizie: bastano a far compilare il bundle
(sono lette a runtime, non a build time), **non** a far girare l'app.

Il fix di §4.5 è quindi **ragionato sul sorgente, non osservato**: poggia su tre
fatti verificati nei file (il batching di React negli event handler; la Modal RN
come view controller presentata — `Modal.js:58`, *"the view will be destroyed"*; e
l'Alert RN che si presenta da `RCTPresentedViewController()`, cioè dalla VC più in
alto). Resta un ragionamento: **chi sblocca la verifica 4 lo confermi sul campo.**
È a basso rischio — rimandare di 250 ms non rompe nulla se la race non si
manifesta — ma non è dimostrato.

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

- **Niente è mai stato eseguito** (ruolo 3, §7.1). Manca un `.env` con le
  credenziali Supabase e un utente di test: l'app fa `throw` all'import di
  `supabase.ts` e comunque si fermerebbe al login. È il **primo** blocco da
  togliere — viene prima della `pk_test`, perché senza login non si arriva né a
  Profilo né alla UpgradeSheet, cioè ai due soli punti da cui si compra il Premium.
- **Il fix di §4.5 è ragionato, non osservato.** Da confermare insieme alla
  verifica 4. Se la race si manifestasse ancora, la leva è `NATIVE_HANDOFF_MS` in
  `useAppActions.tsx`.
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
