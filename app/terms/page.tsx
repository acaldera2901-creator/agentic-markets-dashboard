import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import ClassicChrome from "@/components/classic/ClassicChrome";
import { SiteFooter } from "@/components/SiteFooter";
import { LEGAL_ENTITY } from "@/lib/legal-entity";

export const metadata: Metadata = {
  title: "Terms of Service | BetRedge",
  description: "Terms of Service for BetRedge: accounts, plans, payments, and acceptable use.",
  alternates: { canonical: "/terms" },
};

// #LEGAL-STEVE-1207 — testo da "BetRedge Terms of Service Updated" (Drive, Steve, dicembre 2026).
// Unica deviazione voluta: §4, piani "Free e Pro" invece di "Base e Pro" (decisione di Andrea del
// 07/12: il piano Base non esiste più). Da riportare a Steve.
const H2 = "text-sm font-semibold text-[var(--am-text)] uppercase tracking-wider border-b border-[var(--am-line)] pb-2";
const P = "text-xs leading-relaxed";
const UL = "text-xs space-y-2 list-disc list-inside";
const A = "underline hover:text-[var(--am-coral)]";
const S = "text-[var(--am-text)]";
const mail = <a href={`mailto:${LEGAL_ENTITY.contactEmail}`} className={A}>{LEGAL_ENTITY.contactEmail}</a>;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className={H2}>{title}</h2>
      {children}
    </section>
  );
}

const helplines = (
  <ul className={UL}>
    <li>BeGambleAware — <a href="https://www.begambleaware.org" target="_blank" rel="noopener noreferrer" className={A}>https://www.begambleaware.org</a></li>
    <li>GamCare — <a href="https://www.gamcare.org.uk" target="_blank" rel="noopener noreferrer" className={A}>https://www.gamcare.org.uk</a></li>
    <li>Gambling Therapy — <a href="https://www.gamblingtherapy.org" target="_blank" rel="noopener noreferrer" className={A}>https://www.gamblingtherapy.org</a></li>
  </ul>
);

export default function TermsPage() {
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
          <h1 className="text-xl font-bold text-[var(--am-text)]">Terms of Service</h1>
          <p className="text-[11px] text-[var(--am-muted-2)]">Last updated: December 2026</p>
        </div>

        {/* #SITE-ENTITY-0824 — identità da lib/legal-entity.ts (marchio + indirizzo di corrispondenza). */}
        <div className="space-y-2">
          <p className={P}>
            <strong className={S}>Operator:</strong> These Terms are entered into with <strong className={S}>{LEGAL_ENTITY.brand}</strong>, {LEGAL_ENTITY.correspondence}. &ldquo;BetRedge&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo; and &ldquo;our&rdquo; refer to BetRedge.
          </p>
          <p className={P}>Contact: {mail}</p>
        </div>

        <Section title="1. Acceptance of Terms">
          <p className={P}>
            These Terms of Service (&ldquo;Terms&rdquo;) govern your access to and use of the BetRedge platform, website, tools and related services (collectively, the &ldquo;Platform&rdquo;). By creating an account, selecting a plan, or otherwise using the Platform, you agree to these Terms and to our <Link href="/privacy" className={A}>Privacy Policy</Link>. If you do not agree, do not use the Platform.
          </p>
          <p className={P}>
            We may update these Terms from time to time. We will update the &ldquo;Last updated&rdquo; date and, for material changes that affect paid subscribers, provide reasonable notice (for example by email or in-app notice). Continued use after the effective date of the updated Terms constitutes acceptance, except where mandatory law requires additional consent.
          </p>
        </Section>

        <Section title="2. What BetRedge Is — and Is Not">
          <p className={P}>
            BetRedge is a sports prediction and data platform. We provide statistical models, probabilities, market comparisons and informational content about sporting events.
          </p>
          <p className={P}><strong className={S}>BetRedge does not:</strong></p>
          <ul className={UL}>
            <li>accept wagers or bets of any kind;</li>
            <li>hold, manage or transmit funds placed on sporting outcomes;</li>
            <li>operate as a bookmaker, casino, betting exchange or financial intermediary;</li>
            <li>place, transmit or execute bets on your behalf;</li>
            <li>connect to or operate any account you hold with a third-party sportsbook, exchange or payment provider.</li>
          </ul>
          <p className={P}>
            Our content is for <strong className={S}>informational and educational purposes only</strong>. It does <strong className={S}>not</strong> constitute betting advice, investment advice, financial advice or legal advice. Any decision to place a bet with a third party is made solely by you, at your own risk and subject to that third party&rsquo;s terms and applicable law.
          </p>
        </Section>

        <Section title="3. Eligibility">
          <p className={P}>
            You must be at least <strong className={S}>18 years old</strong> (or the age of majority in your jurisdiction, whichever is higher) to use BetRedge. By using the Platform you represent that you meet this requirement.
          </p>
          <p className={P}>
            You are solely responsible for ensuring that your use of the Platform, and of any third-party bookmaker or service we link to, is lawful in your country, state or region. BetRedge is not available where prohibited by local law. We may refuse or restrict access where we reasonably believe access would be unlawful.
          </p>
        </Section>

        <Section title="4. Accounts & Plans">
          {/* #LEGAL-STEVE-1207 — il doc dice "a free tier and paid subscription plans (currently Base and Pro)". */}
          <p className={P}>
            BetRedge offers a free tier and a paid subscription plan (currently Free and Pro). The features included in each plan and the current prices are those displayed on the <Link href="/plans" className={A}>Plans page</Link> at the time of purchase or renewal.
          </p>
          <p className={P}>You are responsible for:</p>
          <ul className={UL}>
            <li>keeping your login credentials secure;</li>
            <li>all activity that occurs under your account;</li>
            <li>ensuring the information you provide is accurate and kept up to date.</li>
          </ul>
          <p className={P}>
            We may suspend or terminate accounts that we reasonably believe are used in breach of these Terms, for fraud prevention, or as required by law.
          </p>
        </Section>

        <Section title="5. Payments & Billing">
          <ul className={UL}>
            <li>Subscription fees are charged in advance for each billing period at the price shown on the Plans page, via the payment methods offered at checkout (card and, where available, cryptocurrency).</li>
            <li>Prices are generally exclusive of applicable taxes, duties or transaction fees; you are responsible for these where the law so requires.</li>
            <li>By subscribing to a recurring plan you authorise us (or our payment provider) to charge the applicable fee for each billing period until you cancel.</li>
            <li>We may change plan prices or features. Price changes apply from your next billing period. We will give reasonable notice of material changes where required by law.</li>
            <li>Cryptocurrency payments, where offered, are one-time payments for a fixed access period (currently 30 days) and do not auto-renew.</li>
          </ul>
        </Section>

        <Section title="6. Renewal, Cancellation, Cooling-off & Refunds">
          <p className={P}>
            <strong className={S}>Auto-renewal.</strong> Recurring card subscriptions renew automatically at the end of each billing period unless cancelled beforehand.
          </p>
          <p className={P}>
            <strong className={S}>Cancellation.</strong> You may cancel a recurring subscription at any time from your account settings or by emailing {mail}. Cancellation stops future renewals; you retain access until the end of the period already paid for.
          </p>
          <p className={P}>
            <strong className={S}>Cooling-off (EU/UK consumers).</strong> If you are a consumer resident in the European Union, European Economic Area or United Kingdom and you purchase a digital subscription online, you generally have a 14-day right to withdraw from the contract under applicable distance-selling rules, unless you have expressly requested that performance begin during the withdrawal period and acknowledged that you will lose the right to withdraw once performance has begun. To exercise the right, contact us at {mail} within the applicable period.
          </p>
          <p className={P}>
            <strong className={S}>Refunds.</strong> Except where a refund is required by mandatory consumer-protection law (including the cooling-off right above), subscription fees already paid are non-refundable. Crypto one-time payments are non-refundable once access has been granted, except where mandatory law requires otherwise.
          </p>
          <p className={P}>
            <strong className={S}>Disputes.</strong> If you believe you were charged in error, contact us promptly at {mail} before initiating a chargeback so we can investigate and resolve the issue directly.
          </p>
        </Section>

        <Section title="7. Affiliate Links & Third Parties">
          <p className={P}>
            BetRedge may display affiliate links to third-party bookmakers, casinos and other operators and may earn a commission if you register or transact with them. This commercial relationship does <strong className={S}>not</strong> affect the independence of our prediction models or the content we publish.
          </p>
          <p className={P}>
            We are not responsible for the products, odds, payouts, terms, customer service, licensing status or conduct of any third-party operator. Your relationship with any third party is governed solely by that party&rsquo;s own terms and privacy policy. You should review those documents before registering or placing any bet.
          </p>
        </Section>

        <Section title="8. No Guarantee of Results">
          <p className={P}>
            Sports outcomes are inherently uncertain. Our predictions, probabilities and track-record figures reflect statistical estimates and historical data, <strong className={S}>not certainties</strong>. Past performance does not guarantee future results. No prediction, probability, model output or track record on the Platform should be understood as a promise of profit or a recommendation to bet.
          </p>
          <p className={P}>You should never bet more than you can afford to lose. Gambling involves risk of loss.</p>
        </Section>

        <Section title="9. Responsible Use & Account Measures">
          <p className={P}>We support responsible gambling. On request you may ask us to:</p>
          <ul className={UL}>
            <li>close your account;</li>
            <li>self-exclude from the Platform for a defined period;</li>
            <li>opt out of promotional and affiliate communications.</li>
          </ul>
          <p className={P}>
            To exercise any of these options, email {mail}. We will process verified requests as promptly as reasonably practicable.
          </p>
          <p className={P}>If you need support with gambling-related concerns, please contact:</p>
          {helplines}
        </Section>

        <Section title="10. Intellectual Property">
          <p className={P}>
            All content, models, algorithms, branding, software, text, graphics and data on the Platform are owned by BetRedge or its licensors and are protected by intellectual-property and other applicable laws.
          </p>
          <p className={P}>
            You are granted a limited, non-exclusive, non-transferable, revocable licence to access and use the Platform for your personal, non-commercial use only, in accordance with these Terms.
          </p>
          <p className={P}>You may <strong className={S}>not</strong>:</p>
          <ul className={UL}>
            <li>copy, scrape, crawl, mirror, resell, redistribute, republish or commercially exploit our predictions, probabilities, track-record data or other content without our prior written consent;</li>
            <li>reverse-engineer or attempt to extract the underlying models or source code except to the limited extent permitted by mandatory law;</li>
            <li>remove or alter any copyright, trademark or other proprietary notices.</li>
          </ul>
        </Section>

        <Section title="11. Acceptable Use">
          <p className={P}>You agree not to misuse the Platform, including by:</p>
          <ul className={UL}>
            <li>attempting to gain unauthorised access to accounts, systems or data;</li>
            <li>interfering with the operation, security or availability of the Platform;</li>
            <li>using automated means (bots, scrapers, etc.) to extract data at a volume or frequency that imposes an unreasonable load or circumvents access controls;</li>
            <li>using the Platform for any unlawful purpose or in any way that violates the rights of others;</li>
            <li>creating multiple accounts to abuse free-tier limits or referral programmes.</li>
          </ul>
          <p className={P}>
            We may suspend or terminate access that we reasonably believe violates these Terms, and we may take technical and legal measures to protect the Platform.
          </p>
        </Section>

        <Section title="12. Disclaimer of Warranties">
          <p className={P}>
            The Platform and all content are provided <strong className={S}>&ldquo;as is&rdquo;</strong> and <strong className={S}>&ldquo;as available&rdquo;</strong> without warranties of any kind, whether express, implied or statutory, including but not limited to warranties of merchantability, fitness for a particular purpose, accuracy, completeness, non-infringement or uninterrupted availability.
          </p>
          <p className={P}>
            We do not warrant that the Platform will be error-free, secure, or continuously available, or that any particular prediction will prove correct.
          </p>
        </Section>

        <Section title="13. Limitation of Liability">
          <p className={P}>
            To the maximum extent permitted by applicable law, BetRedge and its directors, officers, employees and agents shall not be liable for any indirect, incidental, special, consequential, punitive or exemplary damages, or for any loss of profits, revenue, data, goodwill or betting losses, arising out of or in connection with your use of (or inability to use) the Platform or reliance on its content, whether based on contract, tort (including negligence), strict liability or any other theory.
          </p>
          <p className={P}>
            Our total aggregate liability arising out of or relating to these Terms or the Platform shall not exceed the greater of (a) the amount you paid us in the twelve (12) months preceding the claim, or (b) EUR 100.
          </p>
          <p className={P}>
            Nothing in these Terms excludes or limits liability that cannot be excluded or limited under applicable mandatory law (including liability for death or personal injury caused by negligence, or for fraud).
          </p>
        </Section>

        <Section title="14. Indemnity">
          <p className={P}>
            You agree to indemnify and hold harmless BetRedge and its officers, directors and employees from and against any claims, losses, liabilities, damages, costs and expenses (including reasonable legal fees) arising out of or relating to your breach of these Terms, your misuse of the Platform, or your violation of any law or third-party rights.
          </p>
        </Section>

        <Section title="15. Termination">
          <p className={P}>You may stop using the Platform at any time and may request account closure by emailing {mail}.</p>
          <p className={P}>
            We may suspend or terminate your access immediately if you breach these Terms, if we reasonably suspect fraud or abuse, or if required by law or by a competent authority.
          </p>
          <p className={P}>
            Sections that by their nature should survive termination (including intellectual property, disclaimer of warranties, limitation of liability, indemnity, governing law and miscellaneous provisions) will continue to apply.
          </p>
        </Section>

        <Section title="16. Governing Law and Jurisdiction">
          {/* ⚠️ AVVOCATO (#SITE-ENTITY-0824): legge svizzera e foro di Zugo senza un'entità svizzera nominata
              in queste Terms — incoerenza già aperta, il doc di dicembre non la risolve. */}
          <p className={P}>
            These Terms and any dispute arising out of or in connection with them are governed by the substantive laws of <strong className={S}>Switzerland</strong>, excluding its conflict-of-laws rules.
          </p>
          <p className={P}>
            The exclusive place of jurisdiction is the courts of <strong className={S}>Zug, Switzerland</strong>, without prejudice to any mandatory consumer-protection rights (including jurisdiction or choice-of-law rules) that you may enjoy under the law of your country of residence if you are a consumer.
          </p>
        </Section>

        <Section title="17. Miscellaneous">
          <ul className={UL}>
            <li><strong className={S}>Severability.</strong> If any provision of these Terms is held to be invalid or unenforceable, the remaining provisions shall continue in full force and effect.</li>
            <li><strong className={S}>Entire agreement.</strong> These Terms, together with the <Link href="/privacy" className={A}>Privacy Policy</Link> and (where applicable) the <Link href="/affiliates/terms" className={A}>Affiliate Program Terms</Link>, constitute the entire agreement between you and us concerning the Platform and supersede prior or contemporaneous agreements on the same subject.</li>
            <li><strong className={S}>No waiver.</strong> Our failure to enforce any right or provision shall not constitute a waiver of that right or provision.</li>
            <li><strong className={S}>Assignment.</strong> You may not assign or transfer these Terms without our prior written consent. We may assign our rights and obligations to an affiliate or successor in connection with a corporate reorganisation or sale of assets.</li>
            <li><strong className={S}>Language.</strong> The English version of these Terms is the binding version. Any translation is provided for convenience only, except where mandatory law requires otherwise.</li>
          </ul>
        </Section>

        <Section title="18. Contact">
          <p className={P}>Questions about these Terms? Email <strong className={S}>{mail}</strong>.</p>
        </Section>

        <p className="text-[11px] italic leading-relaxed text-[var(--am-muted-2)] pt-6 border-t border-[var(--am-line)]">
          BetRedge shows probabilistic analysis. It does not guarantee profits and does not replace personal risk management. 18+ only. Past performance does not guarantee future results.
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
