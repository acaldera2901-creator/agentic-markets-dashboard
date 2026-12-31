// #DISDETTA-1230 — where a card subscriber cancels, and the plain statement that
// one-time payments never renew. Makes no promise about the next charge date.
import { SHOPIFY_ACCOUNT_URL, type BillingKind } from "@/lib/billing-kind";
import "./billing-note.css";

const COPY = {
  en: { manage: "Manage or cancel", hint: "Opens Shopify: sign in with the email you used at checkout, then open Subscriptions.", once: "One-time payment: no automatic renewal." },
  it: { manage: "Gestisci o disdici", hint: "Si apre Shopify: accedi con l’email usata al pagamento, poi apri Subscriptions.", once: "Pagamento singolo: nessun rinnovo automatico." },
  es: { manage: "Gestionar o cancelar", hint: "Se abre Shopify: entra con el email que usaste al pagar y abre Subscriptions.", once: "Pago único: sin renovación automática." },
  fr: { manage: "Gérer ou résilier", hint: "Shopify s’ouvre : connectez-vous avec l’e-mail utilisé au paiement, puis ouvrez Subscriptions.", once: "Paiement unique : aucun renouvellement automatique." },
  ru: { manage: "Управлять или отменить", hint: "Откроется Shopify: войдите с email, указанным при оплате, и откройте Subscriptions.", once: "Разовый платёж: без автоматического продления." },
} as const;

export function BillingNote({ billing, lang }: { billing: BillingKind | undefined; lang: string }) {
  if (!billing) return null;
  const c = COPY[lang as keyof typeof COPY] ?? COPY.en;
  if (billing === "one_time") return <span className="billing-note">{c.once}</span>;
  return (
    <span className="billing-note">
      <a href={SHOPIFY_ACCOUNT_URL} target="_blank" rel="noopener noreferrer">{c.manage}</a>
      <small>{c.hint}</small>
    </span>
  );
}
