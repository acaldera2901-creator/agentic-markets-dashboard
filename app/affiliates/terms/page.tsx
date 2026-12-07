import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import ClassicChrome from '@/components/classic/ClassicChrome';
import { SiteFooter } from '@/components/SiteFooter';
import { PRIVACY_CONTROLLER, LEGAL_ENTITY } from '@/lib/legal-entity';
import { AFFILIATE_TERMS_PUBLISHED_VERSION } from '@/lib/affiliate/config';

export const metadata: Metadata = { title: 'Affiliate Program Terms | BetRedge', alternates: { canonical: '/affiliates/terms' } };

// #LEGAL-STEVE-1207 — testo da "BetRedge Affiliate Program Terms Updated" (Drive, Steve, dicembre 2026),
// versione aff-2026-12-improved (lib/affiliate/config.ts: testo e versione cambiano nello stesso commit).
// Deviazioni volute dal doc, da riportare a Steve:
//  - controparte e pagatore: il doc dice "BetRedge, 66 Paul Street, London"; qui resta PRIVACY_CONTROLLER,
//    come nella versione v3 (il marchio + una casella di corrispondenza non sono una persona giuridica);
//  - la nota finale del doc ("These improved Terms are intended to clarify…") è una nota di redazione:
//    non pubblicata.
// Tolte con il doc: il paragrafo di transizione della v3 e la traduzione di cortesia IT (il doc non le ha).
const S = 'text-[var(--am-text)]';
const P = 'text-sm leading-relaxed';
const UL = 'text-sm leading-relaxed space-y-1 list-disc list-inside';
const mail = <a href={`mailto:${LEGAL_ENTITY.contactEmail}`} className="underline">{LEGAL_ENTITY.contactEmail}</a>;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-3"><h2 className="text-sm font-semibold text-[var(--am-text)]">{title}</h2>{children}</section>;
}

export default function AffiliateTermsPage() {
  return <div className="min-h-screen font-mono mc-scene-clay" style={{ background: 'var(--am-bg)', color: 'var(--am-muted)' }}>
    <ClassicChrome />
    <main className="legal-sheet max-w-2xl mx-auto my-10 px-7 py-11 space-y-8">
      <Link href="/invite" className="underline">← Invite / Invita</Link>
      <h1 className="text-xl font-bold text-[var(--am-text)]">Affiliate Program Terms</h1>
      <p className="text-xs">Version {AFFILIATE_TERMS_PUBLISHED_VERSION} · Effective date: December 2026</p>
      <p className="text-xs border-l-2 pl-3" style={{ borderColor: 'var(--am-amber)' }}>
        <strong className={S}>Binding language: English.</strong> These Terms are published in English; the English text prevails, whatever language the rest of the site is shown in, except where mandatory law requires otherwise.
      </p>
      {/* #LEGAL-STEVE-1207 — il doc dice "Contracting party and payer: BetRedge, 66 Paul Street, London EC2A 4NA". */}
      <p className={P}>
        <strong className={S}>Contracting party and payer:</strong> {PRIVACY_CONTROLLER.name}, {PRIVACY_CONTROLLER.address}, {PRIVACY_CONTROLLER.uid}. Contact: {mail}. &quot;BetRedge&quot; is a brand operated by {PRIVACY_CONTROLLER.name}. The London address shown elsewhere on the site ({LEGAL_ENTITY.correspondence}) is a correspondence address only and does not identify a different contracting party.
      </p>
      <p className={P}>These Terms supplement the <Link href="/terms" className="underline">Terms of Service</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>. For the affiliate programme, these specific conditions take precedence in case of conflict.</p>

      <Section title="1. Participation">
        <p className={P}>Participation is free and limited to adults (18+) who hold a valid BetRedge account.</p>
        <p className={P}>Enrolment requires acceptance of these Terms, confirmation of age, and separate acceptance of the promotion rules, conduct rules and suspension provisions (Sections 7, 7A and 8).</p>
        <p className={P}>You act as an <strong className={S}>independent</strong> promoter. You cannot enter into contracts, collect money, or make binding statements on behalf of BetRedge.</p>
        <p className={P}>The programme concerns <strong className={S}>BetRedge subscription sales only</strong>. It does <strong className={S}>not</strong> cover wagers, deposits or transactions with bookmakers or casinos.</p>
      </Section>

      <Section title="2. Referral attribution">
        <p className={P}>Use only the personal referral code and link shown in your account (betredge.com/r/CODE or a betredge.com URL containing the ref parameter). Existing codes remain valid.</p>
        <p className={P}>Attribution is based on the referral recorded at the moment of the referred user&rsquo;s registration. Browser consent settings, deleted storage, private browsing, or use of a different device may prevent attribution.</p>
        <p className={P}>The first eligible paid purchase must occur within <strong className={S}>60 days</strong> of registration. Once attributed, subsequent eligible renewals remain attributed to you while your affiliate account remains active.</p>
        <p className={P}>Self-referrals, false or duplicate accounts, internal promotional codes, and fraudulent or abusive purchases do not qualify. Contact support promptly to report a suspected attribution error.</p>
      </Section>

      <Section title="3. Commission">
        <p className={P}>You receive:</p>
        <ul className={UL}>
          <li><strong className={S}>20 %</strong> of the first eligible paid subscription purchase, and</li>
          <li><strong className={S}>7 %</strong> of subsequent eligible renewals (including monthly renewals), with no renewal-count limit while your affiliate account remains active.</li>
        </ul>
        <p className={P}><strong className={S}>Volume tiers</strong> (shown in your account):</p>
        <ul className={UL}>
          <li>10 % renewal rate once five referred users have each made at least one non-refunded paid purchase;</li>
          <li>15 % renewal rate from fifteen such users.</li>
        </ul>
        <p className={P}>A tier counts referred users with at least one non-refunded purchase, applies to every renewal from the moment it is reached, and never lowers the base rate. The rate applied is recorded on each commission line.</p>
        <p className={P}><strong className={S}>Calculation base:</strong> The percentage is applied to the <strong className={S}>gross amount</strong> actually paid by the referred customer for the eligible purchase, in USD, after any discount or promotional code and including any taxes charged, as recorded by the payment provider. Payment-processing and network fees are <strong className={S}>not</strong> deducted.</p>
        <p className={P}><strong className={S}>Non-qualifying purchases:</strong> Free access, manual complimentary activations, fully discounted purchases, purchases not paid in USD, and purchases whose amount cannot be verified do not qualify.</p>
        <p className={P}><strong className={S}>No earnings are guaranteed.</strong> Pending figures are provisional until reconciliation against payment records; they do not constitute an available wallet balance.</p>
      </Section>

      <Section title="4. Verification, holding period and reversals">
        <p className={P}>Commissions remain pending for at least <strong className={S}>60 days</strong> from the original payment and until payment amounts, refunds and attribution have been verified.</p>
        <p className={P}>If a purchase is refunded, charged back or otherwise reversed (in whole or in part) within <strong className={S}>120 days</strong> of the original payment, the corresponding commission is reduced or reversed in the same proportion. If the commission has already been paid, the adjustment is offset against future commissions. A negative balance does <strong className={S}>not</strong> authorise a debit from any external wallet or bank account of yours.</p>
        <p className={P}>We will notify you of material adjustments. You may dispute them through support.</p>
      </Section>

      <Section title="5. Receiving payment">
        <p className={P}>Register a public wallet address in Invite → Wallet, selecting USDT or USDC on the Polygon network (or such other network as we may support and display).</p>
        <p className={P}><strong className={S}>Never</strong> provide a private key or recovery phrase. Confirm that the address accepts the selected token on the chosen network. Changing a registered address triggers a 72-hour safety hold.</p>
        <p className={P}>Payments require:</p>
        <ul className={UL}>
          <li>successful beneficiary and address checks;</li>
          <li>an active affiliate account;</li>
          <li>a verified payable balance of at least <strong className={S}>USD 50</strong>. Smaller balances carry forward.</li>
        </ul>
        <p className={P}>Payments are processed manually in monthly batches once the payout service is enabled. Your account displays status and, where available, the transaction reference. During initial setup, transfers may be disabled; saving a wallet does not mean a payment has been sent.</p>
      </Section>

      <Section title="6. Crypto transfer conditions">
        <p className={P}>Amounts are accounted for in USD and transferred at a nominal rate of one token per USD in the selected stablecoin. BetRedge pays the network fee on the outgoing transfer. Any exchange, conversion or withdrawal charges imposed by your own provider remain your responsibility.</p>
        <p className={P}>The future market value of a stablecoin is not guaranteed. Blockchain transfers and addresses are public; transfers generally cannot be reversed. You are solely responsible for the accuracy of the address and selected network.</p>
        <p className={P}>These Terms do not exclude liability that cannot lawfully be excluded under applicable mandatory law.</p>
      </Section>

      <Section title="7. Conduct and beneficiary information">
        <p className={P}>You must:</p>
        <ul className={UL}>
          <li>provide accurate legal name, country of residence and payment information;</li>
          <li>comply with all applicable tax and reporting obligations in your jurisdiction (you are an independent contractor; BetRedge does not withhold tax on your behalf unless required by law);</li>
          <li>disclose the commercial relationship clearly <strong className={S}>before</strong> a reader clicks a promotional link;</li>
          <li>not promise winnings, earnings or guaranteed results;</li>
          <li>not target minors;</li>
          <li>not spam, impersonate BetRedge, manipulate referral attribution, or promote third-party gambling operators through this programme;</li>
          <li>follow the advertising and consumer-protection rules applicable to you and to your audience.</li>
        </ul>
        <p className={P}>We screen beneficiaries and wallet addresses against applicable sanctions lists and may refuse or delay a payment where required by law. Additional information may be requested to verify eligibility or a payment.</p>
      </Section>

      <Section title="7A. Promotion rules">
        <p className={P}>(a) Promote BetRedge <strong className={S}>only</strong> with your personal referral link (betredge.com/r/CODE or a betredge.com link containing ?ref=CODE). Do <strong className={S}>not</strong> share links to bookmakers or casinos, including BetRedge partner links (/go/…), and do not show or mention betting-operator brands, bonuses or odds offers in content that carries your affiliate link.</p>
        <p className={P}>(b) Comply with the advertising and consumer-protection rules that apply to you and to your audience. Do not buy or target promotion at audiences or jurisdictions where promoting this content is not allowed.</p>
        <p className={P}>(c) Label every promotional post clearly and <strong className={S}>before</strong> any link as advertising (e.g. &ldquo;#ad&rdquo;, &ldquo;#adv&rdquo;, &ldquo;#pubblicità&rdquo; or the platform&rsquo;s paid-partnership tool) and state that you earn a commission.</p>
        <p className={P}>(d) Address adults only. Use the platform&rsquo;s 18+ or age-restriction settings where available. Do not use content that appeals mainly to people under 18.</p>
        <p className={P}>(e) Do not claim or imply earnings, profits, win rates or guaranteed results. You may quote only figures that are published on betredge.com, together with their date and a link to the source.</p>
        <p className={P}>(f) We may ask you to edit or remove non-compliant content. Commissions generated by promotion that breaches this Section 7A do not qualify. Repeated or serious breaches allow suspension under Section 8.</p>
      </Section>

      <Section title="8. Suspension, leaving and changes">
        <p className={P}>You may leave the programme at any time by contacting {mail}.</p>
        <p className={P}>We may suspend enrolment or payments while investigating suspected fraud, inaccurate beneficiary details, sanctions issues or a legal restriction, and will explain the reason where permitted by law. Legitimately earned and verified amounts are not forfeited solely because you leave; their payment remains subject to the verification and holding rules in these Terms.</p>
        <p className={P}>Future commission rates or programme conditions may change with at least <strong className={S}>30 days&rsquo; notice</strong>. Changes will not retroactively reduce commissions already earned and recorded.</p>
        <p className={P}>These Terms are governed by the substantive laws of <strong className={S}>Switzerland</strong>. The exclusive place of jurisdiction is the courts of <strong className={S}>Zug, Switzerland</strong>, without limiting any mandatory rights or rules of jurisdiction that apply to you under the law of your country of residence.</p>
      </Section>

      <Section title="9. Data and support">
        <p className={P}>We store consent versions and timestamps, the referral code, attribution and commission records, beneficiary details, wallet history and payment transaction references. These records support administration, fraud prevention, sanctions screening and payment verification.</p>
        <p className={P}>Affiliates see only <strong className={S}>masked</strong> referral information and must not attempt to identify referred users from it. Public blockchain records cannot be erased by BetRedge.</p>
        <p className={P}>See the <Link href="/privacy" className="underline">Privacy Policy</Link> for the controller, processing purposes, retention periods and your data-protection rights.</p>
        <p className={P}>For questions, corrections, complaints or closing your affiliate account: <strong className={S}>{mail}</strong>.</p>
      </Section>
    </main>
    {/* #INVITE-AFFILIATE-UX-1022 (L3): il footer standard del sito (18+, gioco responsabile, Termini, Privacy),
        in inglese come il documento. */}
    <SiteFooter lang="en" />
  </div>;
}
