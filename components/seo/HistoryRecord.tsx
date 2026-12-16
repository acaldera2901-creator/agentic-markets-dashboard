// components/seo/HistoryRecord.tsx — #SEO-AEO-1216
// Server-rendered summary of the track record on /history: the interactive record is client-rendered, so without this a
// crawler or an AI assistant only saw "Loading verified results…". Same numbers as /api/v2/history, same public fields
// an anonymous visitor sees (no prediction, no probability). The page h1 stays the desk's: this block starts at h2.
import type { RecordSummary } from "@/lib/seo/history-record";

const CSS = `
.seo-record{position:relative;z-index:0;max-width:68ch;margin:0 auto;padding:40px 24px 56px;font-size:15px;line-height:1.7;color:var(--am-muted)}
.seo-record h2{color:var(--am-text);font-size:22px;font-weight:700;letter-spacing:-.015em;margin:0 0 12px}
.seo-record h3{color:var(--am-text);font-size:18px;margin:24px 0 8px}
.seo-record p{margin:0 0 14px}
.seo-record ol{list-style:none;margin:0;padding:0}
.seo-record li{padding:8px 0;border-top:1px solid var(--am-line)}
.seo-record li strong{color:var(--am-text);font-weight:600}
`;

const num = (n: number) => n.toLocaleString("en-GB");
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const day = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
const stamp = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC", hourCycle: "h23" }).format(d) + " UTC";

export function HistoryRecord({ summary, now = new Date() }: { summary: RecordSummary | null; now?: Date }) {
  if (!summary || summary.settled === 0) return null;
  const s = summary;
  return (
    <section className="seo-record" aria-labelledby="record-summary-h">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <h2 id="record-summary-h">Track record summary</h2>
      <p>
        BetRedge publishes the settled results of its eligible pre-match predictions on football and tennis, losses included.
        A result enters the record only when a source confirms it.
      </p>
      <p>
        As of <time dateTime={now.toISOString()}>{stamp(now)}</time>: {num(s.settled)} settled predictions with a verified
        result, {num(s.won)} won and {num(s.lost)} lost.
        {s.hitRate && s.interval95
          ? ` Hit rate ${s.hitRate} (95% interval ${pct(s.interval95.low)}–${pct(s.interval95.high)}).`
          : ""}
      </p>
      {s.coverage != null && s.shownTotal > 0 && (
        <p>
          Coverage: {pct(s.coverage)} of the {num(s.shownTotal)} shown, finished predictions have a verified result.
          The others have no confirmed result and are left out of the figures above.
        </p>
      )}
      {s.sealedNote && <p>{s.sealedNote}</p>}
      <p>Past performance does not guarantee future results.</p>
      {s.rows.length > 0 && (
        <>
          <h3>Latest {s.rows.length} verified results</h3>
          <ol>
            {s.rows.map((r, i) => (
              <li key={`${r.startsAt}|${r.home}|${r.away}|${i}`}>
                <time dateTime={r.startsAt}>{day(r.startsAt)}</time> · {r.competition} ·{" "}
                <strong>{r.home} vs {r.away}</strong>
                {r.finalScore ? ` · Score ${r.finalScore}` : ""} · {r.result === "won" ? "Won" : "Lost"}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
