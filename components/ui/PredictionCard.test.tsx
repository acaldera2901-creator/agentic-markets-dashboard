import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PredictionCard } from "./PredictionCard";
import type { PredictionCardData } from "@/lib/ui/prediction-card";

const data: PredictionCardData = {
  id: "p1", sport: "football", league: "Premier League", home: "Arsenal", away: "Chelsea",
  startsAt: "2026-09-21T19:45:00Z", kickoffLabel: "Today · 20:45", isLive: false,
  pick: "Arsenal to win", modelPct: 64, marketPct: 52, edgePct: 12, confidence: 0.74,
  explanation: "Arsenal's xG trend is stronger than the line implies.",
};

// #RESTYLING-0921 round 4 — la card di livello 1 mostra UN SOLO numero, il
// nostro. Market ed Edge non hanno una riga sulla card.
// #SOLO-NUOVO-1230 — la card è la Slab (components/classic/ClassicSlab.tsx).
describe("PredictionCard", () => {
  it("compact: un solo numero (il nostro), nessun badge di valore, CTA come link", () => {
    render(<PredictionCard data={data} href="/predictions/p1" />);
    const card = screen.getByRole("article");
    expect(card).toHaveAttribute("data-variant", "compact");
    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent("Arsenal");
    expect(screen.getByText("Arsenal to win")).toBeInTheDocument();
    expect(screen.getByText("64")).toBeInTheDocument();
    expect(screen.getByText("Our estimate")).toBeInTheDocument();
    // Il mercato e l'edge NON si vedono qui, e neppure le loro etichette.
    expect(screen.queryByText("52")).toBeNull();
    expect(screen.queryByText(/\+12\.0/)).toBeNull();
    expect(screen.queryByText("Market")).toBeNull();
    expect(screen.queryByText("Edge")).toBeNull();
    // Nella Slab il badge di valore non esiste, nemmeno con 12 punti di scarto.
    expect(screen.queryByText("High edge")).toBeNull();
    const cta = screen.getByRole("link", { name: /view analysis/i });
    expect(cta).toHaveAttribute("href", "/predictions/p1");
    expect(cta).not.toHaveAttribute("data-locked");
    expect(screen.queryByText(/why the model disagrees/i)).toBeNull();
  });
  it("live: badge live col minuto al posto del kickoff", () => {
    render(<PredictionCard data={{ ...data, isLive: true, liveMinute: 58 }} variant="live" href="/p/1" />);
    expect(screen.getByRole("status")).toHaveTextContent("Live");
    expect(screen.queryByText("Today · 20:45")).toBeNull();
  });
  // #LIVE-SCORE-CARD-0925 — Andrea, 25/09: «i risultati devono vedersi e
  // devono essere live come prima del restyle». Il dato (liveScoreLabel)
  // c'era già in HomeLobby (dal ticker orfano), non arrivava mai alla card.
  // #CARD-LAYOUT-0925 — Andrea ha bocciato il punteggio al posto del «vs»
  // (appeso al nome di casa). Ora sta in colonna: un valore per riga, accanto
  // alla squadra a cui appartiene, come su un tabellone.
  it("live con punteggio noto: un valore per squadra al posto del «vs», e la frase intera per chi ascolta", () => {
    render(<PredictionCard data={{ ...data, isLive: true, liveMinute: 58, liveScoreLabel: "2-1" }} variant="live" href="/p/1" />);
    expect([...screen.getByTestId("score-live").children].map((c) => c.textContent)).toEqual(["2", "1"]);
    expect(screen.getByRole("heading", { level: 3 })).toHaveAccessibleName(/Arsenal.*Chelsea.*Live score 2-1$/);
  });
  it("tennis live: un valore per set, nell'ordine in cui si giocano", () => {
    render(<PredictionCard data={{ ...data, sport: "tennis", home: "Alcaraz", away: "Sinner", isLive: true, liveScoreLabel: "6-4 3-6 2-1" }} variant="live" href="/p/1" />);
    expect([...screen.getByTestId("score-live").children].map((c) => c.textContent)).toEqual(["6 3 2", "4 6 1"]);
  });
  it("punteggio in una forma sconosciuta: resta il «vs», mai una cifra nella colonna sbagliata", () => {
    render(<PredictionCard data={{ ...data, isLive: true, liveScoreLabel: "HT" }} variant="live" href="/p/1" />);
    expect(screen.queryByTestId("score-live")).toBeNull();
    expect(screen.queryByText(/live score/i)).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Live");
  });
  it("live ma punteggio non ancora noto: nessuna colonna, nessun trattino a caso", () => {
    render(<PredictionCard data={{ ...data, isLive: true, liveMinute: 3 }} variant="live" href="/p/1" />);
    expect(screen.queryByTestId("score-live")).toBeNull();
    expect(screen.queryByText(/live score/i)).toBeNull();
  });
  it("non live: il punteggio non si mostra anche se per qualche motivo è valorizzato", () => {
    render(<PredictionCard data={{ ...data, isLive: false, liveScoreLabel: "2-1" }} href="/p/1" />);
    expect(screen.queryByTestId("score-live")).toBeNull();
    expect(screen.queryByText("2-1")).toBeNull();
    expect(screen.queryByText(/live score/i)).toBeNull();
  });
  it("la watchlist sta nella riga di testa, il piede resta alla CTA", () => {
    render(<PredictionCard data={data} href="/p/1" saved={false} onToggleWatchlist={() => {}} />);
    const watch = screen.getByRole("button", { name: /watchlist/i });
    expect(watch.closest(".cl-head")).not.toBeNull();
    expect(watch.closest("footer")).toBeNull();
    expect(screen.getByRole("link", { name: /view analysis/i }).closest("footer")).not.toBeNull();
  });
  // #RESTYLING-0921 round 2 — il free tier vede il NUMERO, paga per il LATO.
  // Il lucchetto sta sulla pick: nascondere anche la probabilità toglierebbe
  // alla Home di un anonimo l'unica cosa che spiega il prodotto.
  it("premiumLocked: la nostra percentuale vera, solo la Pick chiusa", () => {
    render(<PredictionCard data={data} variant="premiumLocked" href="/plans" />);
    expect(screen.getByText("64")).toBeInTheDocument();
    expect(screen.queryByText("52")).toBeNull();
    expect(screen.queryByText("High edge")).toBeNull();
    expect(screen.getByText("Pro pick")).toBeInTheDocument();
    expect(screen.queryByText("Arsenal to win")).toBeNull();
    expect(screen.getByRole("link", { name: /unlock analysis/i })).toHaveAttribute("data-locked", "true");
  });
  // Round 4: senza prezzo di mercato la card non aveva più niente da dire in
  // proposito — la nota «no market price yet» parlava di un numero che non è
  // più a schermo. La nostra percentuale c'è lo stesso; il badge no, perché
  // senza mercato non c'è edge.
  it("senza mercato: resta la nostra percentuale, nessun badge", () => {
    render(<PredictionCard data={{ ...data, marketPct: null, edgePct: null }} href="/p/1" />);
    expect(screen.getByText("64")).toBeInTheDocument();
    expect(screen.queryByText(/no market price/i)).toBeNull();
    expect(screen.queryByText("High edge")).toBeNull();
  });
  it("senza probabilità del modello il numero è un trattino, non uno zero", () => {
    render(<PredictionCard data={{ ...data, modelPct: null, marketPct: null, edgePct: null }} href="/p/1" />);
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("0")).toBeNull();
  });
  it("badge esplicito e watchlist controllata", () => {
    const onToggle = vi.fn();
    const onOpen = vi.fn();
    render(<PredictionCard data={data} href="/p/1" badge={{ kind: "starting-soon", label: "Starts in 40 min" }} saved onToggleWatchlist={onToggle} onOpen={onOpen} />);
    expect(screen.getByText("Starts in 40 min")).toHaveAttribute("data-kind", "starting-soon");
    const watch = screen.getByRole("button", { name: /remove from watchlist/i });
    fireEvent.click(watch);
    expect(onToggle).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("link", { name: /view analysis/i }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
  // #INCLUDED-TODAY-0928 — Andrea, 28/09: le card che la quota del giorno ha
  // già aperto (free 3, base 7) devono VEDERSI, non solo «non essere chiuse».
  it("included: linguetta «Included today» e data-included sull'article; assente di default", () => {
    const { unmount } = render(<PredictionCard data={data} href="/p/1" included />);
    expect(screen.getByRole("article")).toHaveAttribute("data-included", "true");
    expect(screen.getByTestId("card-included")).toHaveTextContent("Included today");
    // Tutto il resto della card aperta è intatto: pick, numero, CTA come link.
    expect(screen.getByText("Arsenal to win")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view analysis/i })).not.toHaveAttribute("data-locked");
    unmount();
    render(<PredictionCard data={data} href="/p/1" />);
    expect(screen.getByRole("article")).not.toHaveAttribute("data-included");
    expect(screen.queryByTestId("card-included")).toBeNull();
  });
  // #QUOTA-TZ-FIX-0929 — la card presa in prestito da una giornata futura
  // (#QUOTA-NEXTDAY-0929) è nella quota di oggi ma non si gioca oggi.
  it("included + quotaBorrowed: «In your daily quota», non «Included today», in 5 lingue", () => {
    const { unmount } = render(<PredictionCard data={{ ...data, quotaBorrowed: true }} href="/p/1" included />);
    expect(screen.getByRole("article")).toHaveAttribute("data-included", "true");
    expect(screen.getByTestId("card-included")).toHaveTextContent("In your daily quota");
    expect(screen.getByTestId("card-included")).toHaveAttribute("data-borrowed", "true");
    expect(screen.getByTestId("card-included").textContent).not.toMatch(/today/i);
    unmount();
    const labels = { it: "Nella quota di oggi", es: "En tu cuota de hoy", fr: "Dans votre quota du jour", ru: "В квоте на сегодня" } as const;
    for (const [lang, label] of Object.entries(labels)) {
      const r = render(<PredictionCard data={{ ...data, quotaBorrowed: true }} href="/p/1" included lang={lang as "it"} />);
      expect(screen.getByTestId("card-included")).toHaveTextContent(label);
      r.unmount();
    }
    // La card davvero di oggi resta com'era.
    render(<PredictionCard data={{ ...data, quotaBorrowed: false }} href="/p/1" included />);
    expect(screen.getByTestId("card-included")).toHaveTextContent("Included today");
    expect(screen.getByTestId("card-included")).not.toHaveAttribute("data-borrowed");
  });
  it("included su una card chiusa: ignorato — una card coperta non è mai «inclusa»", () => {
    const { unmount } = render(<PredictionCard data={data} variant="premiumLocked" href="/plans" included />);
    expect(screen.getByRole("article")).not.toHaveAttribute("data-included");
    expect(screen.queryByTestId("card-included")).toBeNull();
    unmount();
    render(<PredictionCard data={{ ...data, locked: true }} href="/plans" included />);
    expect(screen.queryByTestId("card-included")).toBeNull();
  });
  it("included: la linguetta parla la lingua della card", () => {
    render(<PredictionCard data={data} href="/p/1" included lang="it" />);
    expect(screen.getByTestId("card-included")).toHaveTextContent("Inclusa oggi");
  });
  // #I18N-CTA-0924 — unico testo della card rimasto fisso in inglese su tutte
  // le lingue del desk: nessun chiamante passava `lang`.
  it("CTA tradotta quando lang è passato, inglese di default", () => {
    const { unmount } = render(<PredictionCard data={data} href="/p/1" lang="it" />);
    expect(screen.getByRole("link", { name: /vedi l.analisi/i })).toBeInTheDocument();
    unmount();
    render(<PredictionCard data={data} variant="premiumLocked" href="/plans" lang="it" />);
    expect(screen.getByRole("link", { name: /sblocca l.analisi/i })).toBeInTheDocument();
  });
});
