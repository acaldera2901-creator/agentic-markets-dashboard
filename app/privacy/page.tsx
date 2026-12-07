import CookiePreferences from '@/components/CookiePreferences';
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import ClassicChrome from "@/components/classic/ClassicChrome";
import { SiteFooter } from "@/components/SiteFooter";
import { LEGAL_ENTITY, PRIVACY_CONTROLLER } from "@/lib/legal-entity";
import { affiliateHashEnabled } from "@/lib/affiliate/config";

export const metadata: Metadata = {
  title: "Privacy Policy | BetRedge",
  description: "Privacy Policy and GDPR information for BetRedge.",
  alternates: { canonical: "/privacy" },
};

// #LEGAL-STEVE-1207 — testo da "BetRedge Privacy Policy Updated" (Drive, Steve, dicembre 2026).
// Deviazioni volute dal doc, da riportare a Steve (elenco completo nella PR):
//  - titolare: il doc nomina "BetRedge, 66 Paul Street, London"; qui resta PRIVACY_CONTROLLER
//    (#PRIVACY-CONTROLLER-0915, decisione di Andrea: art. 13(1)(a) GDPR vuole una persona giuridica);
//  - am_ref: il doc dice "consent required: Yes", ma lib/referral-code.ts la scrive senza consenso;
//  - righe legate a un trattamento acceso da env restano condizionate all'env (br_analytics_session,
//    hash antifrode, business events): si pubblicano solo quando il trattamento esiste.
const H2 = "text-sm font-semibold text-[var(--am-text)] uppercase tracking-wider border-b border-[var(--am-line)] pb-2";
const H3 = "text-xs font-semibold text-[var(--am-text)]";
const P = "text-xs leading-relaxed";
const UL = "text-xs space-y-2 list-disc list-inside";
const A = "underline hover:text-[var(--am-coral)]";
const S = "text-[var(--am-text)]";
const TH = "text-left align-top font-semibold text-[var(--am-text)] border-b border-[var(--am-line)] py-2 pr-3";
const TD = "align-top border-b border-[var(--am-line)] py-2 pr-3";
const mail = <a href={`mailto:${LEGAL_ENTITY.contactEmail}`} className={A}>{LEGAL_ENTITY.contactEmail}</a>;

function Section({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section className="space-y-3" id={id}>
      <h2 className={H2}>{title}</h2>
      {children}
    </section>
  );
}

// Le chiavi di storage (br_house_dismissed…) vanno a capo solo dopo «_»: su mobile la tabella resta nello schermo.
function breakAtUnderscores(c: ReactNode): ReactNode {
  if (typeof c !== 'string' || !c.includes('_')) return c;
  return c.split('_').map((part, i) => <span key={i}>{i > 0 && <>_<wbr /></>}{part}</span>);
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs leading-relaxed border-collapse">
        <thead>
          <tr>{head.map((h) => <th key={h} scope="col" className={TH}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={TD}>{j === 0 ? breakAtUnderscores(c) : c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

const yes = <strong className={S}>Yes</strong>;

export default function PrivacyPage() {
  const hashOn = affiliateHashEnabled();
  const linkingOn = process.env.NEXT_PUBLIC_ANALYTICS_LINKING_ENABLED === '1';
  return (
    <div className="min-h-screen font-mono mc-scene-clay" data-mc-ground style={{ background: "var(--am-bg)", color: "var(--am-muted)" }}>
      {/* #UI-MACHINA-0802 fase 3 — la scena del fondo cinematico, come sul desk. */}
      <span className="bgfix" aria-hidden="true" />
      <ClassicChrome />
      <div className="legal-sheet max-w-2xl mx-auto my-10 px-7 py-11 space-y-8">
        <div className="space-y-2">
          <Link href="/" className="text-[10px] text-[var(--am-muted-2)] hover:text-[var(--am-coral)] uppercase tracking-wider">
            ← Back to BetRedge
          </Link>
          <h1 className="text-xl font-bold text-[var(--am-text)]">Privacy Policy</h1>
          <p className="text-[11px] text-[var(--am-muted-2)]">Last updated: December 2026</p>
        </div>

        <div className="space-y-3">
          {/* #LEGAL-STEVE-1207 — il doc qui dice "Data controller: BetRedge, 66 Paul Street, London EC2A 4NA".
              Il titolare è nominato solo in §1 (guardia in lib/legal-entity.test.ts). */}
          <p className={P}>
            <strong className={S}>Data controller:</strong> see Section 1. Correspondence address: {LEGAL_ENTITY.brand}, {LEGAL_ENTITY.correspondence}.<br />
            Contact: {mail}
          </p>
          <p className={P}>
            This Privacy Policy explains what personal data we collect, why we collect it, how we use and share it, how long we keep it, and the rights you have under the Swiss Federal Act on Data Protection (FADP), the EU General Data Protection Regulation (GDPR) and, where applicable, the UK GDPR.
          </p>
          <p className={P}>We do <strong className={S}>not</strong> sell your personal data.</p>
        </div>

        <Section title="Quick summary">
          <Table
            head={["What we collect", "Why", "Legal basis (main)"]}
            rows={[
              ["Account details (email, name, plan, preferences)", "Provide the service, manage subscriptions", "Contract"],
              ["Usage events (pseudonymous)", "Improve the product, understand feature use", "Consent (cookies) / legitimate interest"],
              ["Acquisition source & approximate sign-up location", "Understand channels and markets", "Legitimate interest"],
              ["Payment-related data", "Process subscriptions", "Contract + legal obligation"],
              ["Marketing preferences", "Send product news / offers (where opted in)", "Consent or soft opt-in"],
              ["Technical logs (IP, browser)", "Security, abuse prevention", "Legitimate interest"],
            ]}
          />
          <p className={P}>
            You can withdraw analytics consent at any time via the cookie banner or by contacting us. You can unsubscribe from marketing emails with one click.
          </p>
        </Section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-[var(--am-text)] uppercase tracking-wider border-b border-[var(--am-line)] pb-2">1. Controller and contact</h2>
          {/* #PRIVACY-CONTROLLER-0915 — qui, e SOLO qui, il titolare del trattamento
              è nominato per intero: l'art. 13(1)(a) GDPR pretende l'identità di una
              persona giuridica, e "marchio + casella di corrispondenza" non lo è.
              Decisione esplicita di Andrea del 2026-09-15.
              #LEGAL-STEVE-1207 — il doc di dicembre dice "BetRedge is the data controller":
              non applicato, segnalato ad Andrea.
              ⚠️ NON estendere a footer del sito, footer email, /terms o /widget. */}
          <p className="text-xs leading-relaxed">
            For personal data processed in connection with the BetRedge platform (website, tools, accounts and related services), the data controller is <strong className="text-[var(--am-text)]">{PRIVACY_CONTROLLER.name}</strong>, {PRIVACY_CONTROLLER.address} — <span className="whitespace-nowrap">UID {PRIVACY_CONTROLLER.uid}</span>. &quot;BetRedge&quot; is a brand operated by {PRIVACY_CONTROLLER.name}.
          </p>
          <p className="text-xs leading-relaxed">
            For privacy requests (access, deletion, objection, etc.) email <a href={`mailto:${LEGAL_ENTITY.contactEmail}`} className="underline hover:text-[var(--am-coral)]"><strong className="text-[var(--am-text)]">{LEGAL_ENTITY.contactEmail}</strong></a>. We will respond within the time limits required by applicable law.
          </p>
          <p className="text-xs leading-relaxed">You may also lodge a complaint with:</p>
          <ul className="text-xs space-y-2 list-disc list-inside">
            <li>the Swiss Federal Data Protection and Information Commissioner (FDPIC), or</li>
            <li>your local supervisory authority in the EEA or UK (for example the ICO in the United Kingdom).</li>
          </ul>
        </section>

        <Section title="2. Data we collect">
          <h3 className={H3}>2.1 Profile / account data</h3>
          <p className={P}>When you create an account (free or paid) we store:</p>
          <ul className={UL}>
            <li>email address</li>
            <li>selected plan and subscription status</li>
            <li>name (if provided)</li>
            <li>language and timezone preferences</li>
            <li>marketing-consent flag and timestamps</li>
            <li>interface preferences (language, theme) — also cached in localStorage</li>
          </ul>

          <h3 className={H3}>2.2 Usage events</h3>
          <p className={P}>
            We record product-usage events (page/tab views, clicks, plan views, partner-link clicks, sign-up and checkout steps) in our first-party database. These events do <strong className={S}>not</strong> contain your name or email by default.
          </p>
          <p className={P}>
            A randomly generated session identifier makes consenting events pseudonymous. This identifier is created and sent <strong className={S}>only after you accept cookies</strong> via the banner. If you decline (or have not answered), events are still counted but carry no identifier and cannot be linked across sessions.
          </p>
          <p className={P}>
            Where you are logged in and have given analytics consent, the session can be associated with an internal profile UUID.
          </p>
          {/* Non nel doc di dicembre: paragrafo già pubblicato, mostrato solo quando il trattamento è acceso. */}
          {process.env.BUSINESS_EVENTS_ENABLED==='1'&&<p className={P}>Business event analytics record registrations, activations and granted purchases using internal profile UUIDs and order references, without email addresses or names. These analytics identifiers expire after 14 months; underlying account and payment records follow their separate retention rules.</p>}

          <h3 className={H3}>2.3 Acquisition source</h3>
          <p className={P}>
            When you create an account we store how you first reached the site (campaign parameters, referring website, first landing page). This is first-party data. It is stored in localStorage only if you have accepted cookies; otherwise we read the parameters present on the sign-up request itself.
          </p>

          {/* #G2-TRACKING-1110 — signup_country/region/city da header geo di Vercel (lib/signup-tracking.ts). */}
          <h3 className={H3}>2.4 Sign-up location</h3>
          <p className={P} data-testid="privacy-signup-location">
            At the moment of registration our hosting provider derives an approximate country, region and city from your IP address. The IP address itself is <strong className={S}>not</strong> stored with your profile. We use the approximate location to understand markets and channel performance (legitimate interest). You may object (see Section 7).
          </p>

          <h3 className={H3}>2.5 Payment and subscription data</h3>
          <p className={P}>
            For paying users we store name, email, plan, billing period and payment-method metadata (processed securely; card details are handled by the payment provider). Crypto payment references may also be stored where applicable.
          </p>

          <h3 className={H3}>2.6 Technical data</h3>
          <p className={P}>
            Standard server logs (IP address, browser/user-agent, request timestamps, error logs) retained for up to 30 days for security, rate-limiting and abuse prevention.
          </p>

          <h3 className={H3}>2.7 Affiliate-programme data</h3>
          <p className={P}>
            If you join the subscription affiliate programme we store referral code, accepted terms version and timestamps, attribution records, commission and adjustment records, and (if you register a payout wallet) legal name, country, declarations, selected asset/network, wallet-address history and verification status. See also the <Link href="/affiliates/terms" className={A}>Affiliate Program Terms</Link> and Section 11 below.
          </p>

          {/* #AFFILIATE-TERMS-V3-1022 — pubblicato SOLO quando AFFILIATE_HASH_SECRET è impostato: senza
              segreto nessun HMAC viene scritto. La pagina si rigenera al deploy che segue il cambio di env. */}
          {hashOn && (
            <>
              <h3 className={H3}>2.8 Fraud-prevention hashes (affiliate)</h3>
              <p className={P} data-testid="privacy-affiliate-hmac">
                To detect self-referrals we may store a keyed hash (HMAC) of IP address + date (and, for link visits, user-agent). The raw IP and user-agent are <strong className={S}>not</strong> stored. Records are deleted after 90 days.
              </p>
            </>
          )}
        </Section>

        <Section title="3. Legal bases">
          <p className={P}>We process personal data on the following bases:</p>
          <ul className={UL}>
            <li><strong className={S}>Contract performance</strong> (Art. 6(1)(b) GDPR / equivalent under FADP) — providing the account, subscription and prediction service you requested.</li>
            <li><strong className={S}>Consent</strong> (Art. 6(1)(a) GDPR) — non-essential cookies/local storage, product analytics identifiers, and marketing emails to free users who have opted in. You may withdraw consent at any time.</li>
            <li><strong className={S}>Legitimate interest</strong> (Art. 6(1)(f) GDPR) — security and abuse prevention, approximate sign-up location, soft opt-in marketing to existing/former paying clients (similar products/services), fraud prevention in the affiliate programme, and aggregated analytics after identifiers are stripped. You may object.</li>
            <li><strong className={S}>Legal obligation</strong> — retention of certain payment and accounting records.</li>
          </ul>
        </Section>

        <Section title="4. Cookies and local / session storage">
          <p className={P}>
            We use only the storage items listed below. Non-essential items are set <strong className={S}>only after</strong> you accept via the cookie banner.
          </p>
          <CookiePreferences/>
          <Table
            head={["Key", "Type", "Purpose", "Consent required?"]}
            rows={[
              ["gdpr_consent", "localStorage", "Records your cookie-banner choice so we can honour it", "No (strictly necessary)"],
              ["agentic-lang", "localStorage", "Interface language preference", "No (preference you set)"],
              ["br_house_dismissed", "localStorage", "Remembers that you closed an in-app promotional banner", "No"],
              ...(linkingOn ? [["br_analytics_session", "secure httpOnly cookie", "Groups consenting usage events; links to profile UUID after login. Expires ≤ 24 h / session end", yes]] : []),
              ["am_attrib", "localStorage", "Acquisition source (campaign, referrer, landing page)", yes],
              // #LEGAL-STEVE-1207 — il doc dice "Yes (not strictly necessary)". Oggi am_ref NON aspetta il
              // consenso (lib/referral-code.ts, app/landing-client.tsx): finché non arriva il gate si dichiara
              // solo "not strictly necessary", come la pagina precedente. Segnalato ad Andrea.
              ["am_ref", "localStorage", "Referral code from invite link (expires after 60 days)", "Not strictly necessary"],
              ["am_sid", "sessionStorage", "Random session identifier for usage events (discarded when tab closes)", yes],
            ]}
          />
          <p className={P}><strong className={S}>Third-party tools</strong> (loaded only after acceptance):</p>
          <ul className={UL}>
            <li>Live-chat provider (Tawk.to) — sets its own cookies.</li>
            <li>Google tools (Tag Manager, Analytics 4, Ads) and Meta Pixel — where active. Consent signals are passed via Consent Mode; without acceptance these tools remain fully disabled.</li>
          </ul>
          <p className={P}>
            Partner (bookmaker/casino) links may set their own cookies once you click through. Please review the relevant operator&rsquo;s privacy policy.
          </p>
          <p className={P}>
            You can change or withdraw analytics consent at any time via the cookie banner controls or by contacting us.
          </p>
        </Section>

        <Section title="5. Data sharing and international transfers">
          <p className={P}>We do <strong className={S}>not</strong> sell personal data.</p>
          <p className={P}>We share data only with:</p>
          <ul className={UL}>
            <li><strong className={S}>Supabase</strong> (EU-hosted) — database.</li>
            <li><strong className={S}>Vercel</strong> (US) — application hosting (DPA in place).</li>
            <li><strong className={S}>Resend, Inc.</strong> (US) — transactional and marketing email delivery (processor under DPA; transfers covered by Standard Contractual Clauses and/or EU-US Data Privacy Framework).</li>
            <li><strong className={S}>Google LLC and Meta Platforms, Inc.</strong> (US) — only if you have accepted cookies; transfers covered by the EU-US Data Privacy Framework and/or SCCs.</li>
            <li>Payment processors necessary to complete subscriptions.</li>
            <li>Professional advisers or authorities where required by law or to protect our rights.</li>
          </ul>
          <p className={P}>No other third parties receive your personal data for their own purposes.</p>
        </Section>

        <Section title="6. Retention">
          <Table
            head={["Category", "Retention"]}
            rows={[
              ["Profile / account data", "Until account deletion request is processed + short grace period; paying-client records retained 2 years after closure for legal/tax purposes, then deleted"],
              ["Sign-up location", "Deleted together with the profile"],
              ["Usage-event session identifiers", "Maximum 14 months, then stripped (events remain as anonymous counts)"],
              ["Technical server logs", "Up to 30 days"],
              ["Affiliate commission & accounting records", "As required by Swiss accounting law (typically 10 years)"],
              ...(hashOn ? [["Fraud-prevention hashes", "90 days"]] : []),
              ["Marketing list", "Until you withdraw consent / object; opt-in timestamp retained as proof"],
            ]}
          />
          <p className={P}>You can delete browser-stored data at any time by clearing localStorage / cookies.</p>
        </Section>

        <Section title="7. Your rights">
          <p className={P}>Depending on your location you have the right to:</p>
          <ul className={UL}>
            <li><strong className={S}>Access</strong> the personal data we hold about you</li>
            <li><strong className={S}>Rectification</strong> of inaccurate data</li>
            <li><strong className={S}>Erasure</strong> (&ldquo;right to be forgotten&rdquo;) in certain circumstances</li>
            <li><strong className={S}>Restriction</strong> of processing</li>
            <li><strong className={S}>Data portability</strong></li>
            <li><strong className={S}>Object</strong> to processing based on legitimate interest (including marketing and approximate location)</li>
            <li><strong className={S}>Withdraw consent</strong> at any time (does not affect prior lawful processing)</li>
            <li>Lodge a complaint with a supervisory authority</li>
          </ul>
          <p className={P}>
            To exercise any of these rights, email <strong className={S}>{mail}</strong>. We may need to verify your identity. We will respond within the statutory time limits.
          </p>
        </Section>

        <Section title="8. Responsible gambling and age restriction">
          <p className={P}>
            BetRedge provides sports prediction data for informational purposes only. Past performance does not guarantee future results. The service is strictly for users aged <strong className={S}>18 and over</strong>.
          </p>
          <p className={P}>If you need help with gambling-related concerns:</p>
          <ul className={UL}>
            <li>BeGambleAware — <a href="https://www.begambleaware.org" target="_blank" rel="noopener noreferrer" className={A}>https://www.begambleaware.org</a></li>
            <li>GamCare — <a href="https://www.gamcare.org.uk" target="_blank" rel="noopener noreferrer" className={A}>https://www.gamcare.org.uk</a></li>
            <li>Gambling Therapy — <a href="https://www.gamblingtherapy.org" target="_blank" rel="noopener noreferrer" className={A}>https://www.gamblingtherapy.org</a></li>
          </ul>
        </Section>

        <Section title="9. Affiliate disclosure">
          <p className={P}>
            Some links on the Platform are commercial affiliate links. We may receive a commission if you register with a partner bookmaker or casino. This does not affect the independence of our prediction models. See also Section 7 of the <Link href="/terms" className={A}>Terms of Service</Link>.
          </p>
        </Section>

        <Section title="10. Direct marketing">
          <p className={P}>
            <strong className={S}>Free users / prospects:</strong> We send marketing emails only if you have given explicit consent (unticked opt-in at sign-up).<br />
            <strong className={S}>Current and former paying clients:</strong> We may rely on the &ldquo;soft opt-in&rdquo; for similar products/services, with a free and easy right to object at any time.
          </p>
          <p className={P}>
            Every marketing email contains a one-click unsubscribe link. You can also object by emailing {mail}. Unsubscribing does not affect service-related transactional emails.
          </p>
        </Section>

        <Section title="11. Subscription Affiliate Programme – additional processing" id="affiliate-program">
          <p className={P}>
            If you enrol as an affiliate we process the data described in Section 2.7 for programme administration, commission calculation, fraud prevention, sanctions screening and payment. Affiliates see only <strong className={S}>masked</strong> information about referred users (never email or name).
          </p>
          <p className={P}>
            Wallet addresses and on-chain transactions are public by nature of the blockchain; BetRedge cannot erase them. We never request private keys or recovery phrases.
          </p>
          <p className={P}>See the <Link href="/affiliates/terms" className={A}><strong className={S}>Affiliate Program Terms</strong></Link> for the commercial conditions.</p>
        </Section>

        <Section title="12. Children’s data">
          <p className={P}>
            The Platform is not directed at individuals under 18. We do not knowingly collect personal data from children. If we become aware that we have collected such data we will delete it promptly.
          </p>
        </Section>

        <Section title="13. Changes to this Policy">
          <p className={P}>
            We may update this Privacy Policy from time to time. We will update the &ldquo;Last updated&rdquo; date. For material changes that affect the way we process personal data on the basis of consent, we will seek fresh consent or provide prominent notice as required by law. Continued use of the Platform after non-material changes constitutes acceptance of the updated Policy.
          </p>
        </Section>

        <Section title="14. Contact">
          <p className={P}>Privacy questions or requests: <strong className={S}>{mail}</strong></p>
        </Section>

        <p className="text-[11px] italic leading-relaxed text-[var(--am-muted-2)] pt-6 border-t border-[var(--am-line)]">
          BetRedge shows probabilistic analysis. It does not guarantee profits and does not replace personal risk management. 18+ only.
        </p>

        <div className="pt-8 border-t border-[var(--am-line)] text-center">
          <Link href="/" className="text-[10px] text-[var(--am-muted-2)] hover:text-[var(--am-coral)] uppercase tracking-wider">
            ← Return to BetRedge
          </Link>
        </div>
      </div>
      {/* #LEGAL-FOOTER-1022: footer standard del sito (18+, gioco responsabile, Termini, Privacy), come /affiliates/terms. */}
      <SiteFooter lang="en" />
    </div>
  );
}
