// lib/referral-code.ts — #REFERRAL-SIGNUP-UX
// Cattura/lettura del codice referral in localStorage, client-only.
// - first-touch: non sovrascrive un ref valido già presente (l'attribuzione va
//   al PRIMO creator che ha portato l'utente).
// - scadenza: un ref più vecchio di 60gg viene ignorato (e ripulito) → niente
//   attribuzione "eterna" a un click vecchio mesi.
// - backward-compat: i vecchi valori in chiaro (senza timestamp) restano validi.
// - consenso (#AMREF-CONSENT-1207): la privacy pubblicata elenca am_ref come
//   «Consent required: Yes (not strictly necessary)». Si scrive e si rilegge
//   in localStorage SOLO con gdpr_consent === "accepted" (la stessa chiave e lo
//   stesso evento del CookieBanner). Senza consenso il codice resta in memoria
//   per la sola pagina aperta e la URL resta la rete di sicurezza: è la regola
//   di §2.3 della privacy («otherwise we read the parameters present on the
//   sign-up request itself»). Se l'Accept arriva dopo, il codice in memoria
//   viene scritto allora.

const KEY = "am_ref";
const CONSENT_KEY = "gdpr_consent";
const CONSENT_EVENT = "betredge:gdpr-consent";
const MAX_AGE_MS = 60 * 24 * 60 * 60 * 1000; // 60 giorni
const RE = /^[A-Z0-9_-]{2,20}$/;

export function normalizeRefCode(raw: string): string | null {
  // #REFERRAL-HARDENING (audit #4): niente slice PRIMA della regex — un codice
  // di 21+ caratteri veniva troncato in silenzio a 20 e diventava "valido ma
  // diverso" → attribuzione persa senza feedback. Ora un codice troppo lungo è
  // semplicemente invalido (la regex già limita a 20).
  const c = (raw || "").trim().toUpperCase();
  return RE.test(c) ? c : null;
}

// Legge il codice referral valido e non scaduto (o null).
export function readRefCode(): string | null {
  if (typeof window === "undefined") return null;
  if (!hasConsent()) return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    // Vecchio formato: codice in chiaro (nessun timestamp → nessuna scadenza nota).
    if (raw[0] !== "{") return normalizeRefCode(raw);
    const o = JSON.parse(raw) as { c?: string; t?: number };
    const c = normalizeRefCode(o?.c ?? "");
    if (!c) return null;
    if (typeof o.t === "number" && Date.now() - o.t > MAX_AGE_MS) {
      window.localStorage.removeItem(KEY);
      return null;
    }
    return c;
  } catch {
    return null;
  }
}

// #INVITE-ROBUSTNESS-0813 — il codice valido ADESSO, con la URL come rete di
// sicurezza. Misurato il 2026-08-13: con lo storage bloccato (Safari privato,
// browser interni di WhatsApp/Instagram) `writeRefCode` è un no-op e il codice
// spariva senza che nessuno se ne accorgesse — la pagina caricava, l'utente si
// iscriveva, e il mese gratis non arrivava mai.
//
// L'ordine NON è arbitrario: lo storage vince sulla URL, altrimenti un link
// nuovo aperto da chi era già stato attribuito a qualcun altro ruberebbe
// l'attribuzione — la regola first-touch di questo file.
//
// `search` è iniettabile per i test; in pagina si chiama senza argomenti.
export function currentRefCode(search?: string): string | null {
  const stored = readRefCode();
  if (stored) return stored;
  if (pending) return pending;
  if (search === undefined && typeof window === "undefined") return null;
  try {
    const qs = search ?? window.location.search;
    return normalizeRefCode(new URLSearchParams(qs).get("ref") ?? "");
  } catch {
    return null;
  }
}

// Codice ricevuto senza consenso: solo in memoria, mai su disco (first-touch
// anche qui). Vive quanto la pagina; con l'Accept passa in localStorage.
let pending: string | null = null;
let listening = false;

function hasConsent(): boolean {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === "accepted";
  } catch {
    return false;
  }
}

function persist(code: string): void {
  try {
    if (readRefCode()) return; // first-touch: non sovrascrivere
    window.localStorage.setItem(KEY, JSON.stringify({ c: code, t: Date.now() }));
  } catch {
    /* storage bloccato: no-op */
  }
}

function flushPending(): void {
  if (!pending || !hasConsent()) return;
  persist(pending);
  pending = null;
}

// Scrive il codice (first-touch): salva solo se non c'è già un ref valido e
// solo col consenso; altrimenti lo tiene in memoria fino all'Accept.
export function writeRefCode(raw: string): void {
  if (typeof window === "undefined") return;
  const code = normalizeRefCode(raw);
  if (!code) return;
  if (hasConsent()) {
    persist(code);
    return;
  }
  pending ??= code;
  if (!listening) {
    listening = true;
    window.addEventListener(CONSENT_EVENT, flushPending);
  }
}
