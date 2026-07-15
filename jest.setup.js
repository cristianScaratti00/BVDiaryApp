// ============================================================================
// Setup dei test (preset jest-expo).
//
// Gira PRIMA di ogni file di test, quindi prima che i moduli vengano importati:
// è il posto giusto per le variabili d'ambiente lette a livello di modulo.
//
// src/lib/supabase.ts LANCIA all'import se URL/anon key mancano. I test che
// toccano quel modulo lo mockano, ma basta un import indiretto perché il throw
// faccia fallire l'intero file: questi valori fittizi lo tengono buono.
// Non è una configurazione reale — nessun test fa rete.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://test.supabase.co'
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-di-test'

// Nessuna publishable key ⇒ modalità `mock`: è il default anche in produzione
// (vedi .env.example). I test che vogliono `test`/`live` la impostano da sé,
// ricaricando il modulo con jest.resetModules().
//
// NB: sotto jest `process.env` resta VIVO — babel-preset-expo non fa l'inlining
// statico di EXPO_PUBLIC_* che fa nel bundle. È ciò che rende possibile
// pilotare paymentsMode() dai test.
process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY = ''
