// ============================================================================
// Analytics — stub per mobile.
// Sul web l'app usava @vercel/analytics; su React Native al momento è un no-op,
// così il resto del codice può continuare a chiamare `track(...)` invariato.
// Punto unico dove agganciare in futuro un provider (es. PostHog/Amplitude).
// ============================================================================
export function track(_event: string, _props?: Record<string, unknown>): void {
  // no-op
}
