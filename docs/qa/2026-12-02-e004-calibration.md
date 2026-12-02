# BETREDGE — evidenze tecniche per HEAD TECH e SEO

Data: 2026-12-02. Base PR #630: c55e3d8b. Patch 13009da7 pubblicata sul branch della PR con APPROVE #E004-QA-1202; nessun rilascio in produzione.

## P1 — E004 / attribuzione registrazioni

Fatti verificati:
- Proprietà QA 565803522, stream 16411988147, measurement ID G-TQYEZNC7S6; produzione distinta G-8XWQD5N6T7.
- Preview esaminata: https://betredge-egk6vw15n-betredge.vercel.app/ . Tag Assistant ha osservato un page_view verso region1.google-analytics.com/g/collect con ID QA corretto, client_id, session_id e URL controllato con utm_source=e004_controlled&utm_medium=referral&utm_campaign=e004_20261202.
- La sessione era riutilizzata: questo NON certifica una nuova acquisizione né l'attribuzione della registrazione.
- GA QA, periodo 25 novembre–1 dicembre: un evento, session channel Unassigned, nessun dato source/medium. Il vecchio test con UTM google/organic non prova traffico organico reale.
- Enhanced measurement risulta attivo. Nessuna modifica alle impostazioni Google pubblicata.
- Il componente non aggiornava a granted un tag già caricato dopo revoca e nuova accettazione. Due test (evento locale e storage cross-tab) fallivano prima della patch e passano dopo. La correzione mantiene ad_storage denied.
- Il difetto del consenso NON è dimostrato come causa dell'Unassigned storico.

Validazione locale:
- 4 file / 12 test mirati passano (consenso, configurazione, signup, route).
- npx tsc --noEmit: exit 0.
- Suite completa: 379 file passano, 1 fallisce, 1 skipped; 4253 test passano, 1 fallisce, 57 skipped. Errore estraneo alla patch: lib/v3c/news/emma-pipeline.test.ts, compose-logo.py non trova PIL.

Accettazione ancora aperta: registrazione reale riuscita sulla versione corretta, un solo sign_up, attribuzione coerente con nuova sessione controllata, poi percorso organico autentico separato. Non basta HTTP 2xx Measurement Protocol: verificare payload col validation endpoint e processamento in GA.

Sequenza proposta per il prossimo test QA: nuova sessione pulita; ingresso con campagna e referral controllati; consenso e page_view osservati; acquisizione client/session ID; registrazione QA unica; verifica risposta e riga profilo; verifica un solo sign_up con gli stessi ID; attesa report processato con intervallo esplicito. Non forzare source/medium organic. Il test organico richiede un ingresso effettivo da SERP alla produzione indicizzata e autorizzata.

Documentazione tecnica: https://developers.google.com/analytics/devguides/collection/protocol/ga4/use-cases e https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference . Il collegamento alla sessione online richiede ID coerenti e vincoli temporali rispettati.

## Aggiornamento QA dopo APPROVE #E004-QA-1202

- Push riuscito su codex/e004-ga4-signup: c55e3d8b → 13009da7.
- Deployment dpl_Ehbc8yip2rxEWttiS5Bi2aWRwQHe, target preview, stato Ready verificato il 2 dicembre intorno alle 13:15 UTC. Build riferita al commit 13009da7.
- URL: https://betredge-742wstcva-betredge.vercel.app/ . GET autenticata tramite Vercel CLI: HTTP 200.
- Le sette variabili QA risultano associate al branch preview; sono sensitive e non esportabili. Il valore vuoto nell'export CLI non prova che siano assenti nel deployment. Nessuna variabile modificata.
- Blocco browser: la sessione Vercel iniziale apparteneva a un account senza accesso alla preview. Il login GitHub richiede autenticazione; il tentativo Google non ha completato il login. Occorre una sessione browser autorizzata per proseguire il test end-to-end con page_view e signup della stessa sessione.
- Nessuna nuova registrazione eseguita, nessuna attribuzione dichiarata verificata. La produzione non è stata rilasciata né modificata.

## P3 — calibrazione: numeri riprodotti

Fonte: GET read-only Supabase pick_ledger con relazione pick_settlement; estrazione live del 2 dicembre. Sport football, gruppo match_predictions / football-v4-xg-model. Banda probabilità selezionata: 0.60 <= p < 0.70.

| Cutoff esclusivo su commence_time (UTC) | Casi eleggibili totali | Casi banda | Successi banda | Frequenza osservata |
|---|---:|---:|---:|---:|
| 2026-11-25T00:00:00Z | 765 | 165 | 126 | 76.3636% |
| 2026-11-26T00:00:00Z | 771 | 166 | 126 | 75.9036% |
| Nessun cutoff | 795 | 174 | 131 | 75.2874% |

Quindi «fino al 25 novembre incluso UTC» corrisponde al secondo caso: 166 / 75.9%. Il dato 174 / 75.3% include otto casi ulteriori nella banda, cinque successi e tre insuccessi. Non scambiare commence_time con captured_at. Intervallo captured_at della coorte completa: 25 giugno–27 novembre 2026.

Contabilità estrazione football completa, in ordine di esclusione:
- 4225 righe lette, 41 backfill o catturate dopo/alla partenza.
- 205 senza settlement.
- 2919 con ultimo settlement diverso da won/lost: 2825 void e 94 unresolved.
- 265 con pick o outcome non riconciliabile alle etichette HOME/DRAW/AWAY.
- 795 eleggibili. Somma riconciliata: 41+205+2919+265+795=4225.
I conteggi delle esclusioni sono sull'estrazione completa, NON sulla coorte con cutoff. Void e unresolved sono esclusi dal denominatore, non perdite. I conteggi per singola lega citati nelle bozze editoriali non sono stati riverificati qui.

Procedura riprodotta dal programma esistente /tmp/betredge-calibration-readonly.py:
1. GET pick_ledger, sport=eq.football, order=id.asc, limit=1000 e offset crescente; selezionare id,source_table,source_id,model_version,is_backfill,captured_at,commence_time,pick,home_team,away_team,p_home,p_draw,p_away,pick_settlement(id,settlement_revision,settled_at,result,outcome).
2. Escludere is_backfill oppure captured_at >= commence_time.
3. Selezionare settlement massimo per (settlement_revision con null=-1, settled_at, id); conservare won/lost.
4. Esigere probabilità numeriche in [0,1] e somma entro 0.005 da uno; riconciliare pick/outcome.
5. Raggruppare per source_table/model_version, deduplicare source_id: l'ultima riga valida nell'ordine id.asc sostituisce le precedenti.
6. Applicare cutoff commence_time alla riga mantenuta; selezionare banda [0.60,0.70); successo = outcome == pick. Percentuale = successi/casi.

Limiti di riproducibilità da risolvere prima di presentare il report come storico immutabile:
- Query live e settlement revisionabili: cutoff della partita non equivale a settlement noto al cutoff.
- Lo script originale ha limite 25000 righe e confronta timestamp come stringhe; standardizzare UTC e paginazione fino a esaurimento.
- Deduplica per ordine ID non dimostra selezione del primo pronostico sigillato: rendere esplicita questa scelta, senza modificarla silenziosamente.
- Per rerun esatto servono snapshot con hash, data estrazione, versione query/script e policy settlement/as-of. Qui non è stato creato uno snapshot persistente dei dati.

Requisiti per SEO (nessun file editoriale modificato): mantenere insieme cutoff UTC, modello, banda, numeratore/denominatore e policy void; usare 126/166=75.9% se il testo termina al 25 novembre incluso; non mescolare 131/174=75.3% con quel cutoff; distinguere frequenza osservata da probabilità media prevista e non presentare una sola banda come prova generale di calibrazione.

## Prossime azioni, costo e impatto

1. P1: pubblicare la patch in preview e verificare una registrazione controllata end-to-end. Sforzo stimato basso/medio, con attesa di processamento GA; ROI qualitativo alto perché evita decisioni su attribuzione non validata. Root cause storico ancora aperto.
2. P1: verifica organica reale separata dopo gate di produzione. Sforzo stimato medio; dipende da rilascio, indicizzazione e disponibilità del percorso reale. Nessuna stima numerica di conversion uplift disponibile.
3. P3: congelare coorte e policy as-of prima della pubblicazione editoriale. Sforzo stimato basso/medio; riduce incongruenze e successive rilavorazioni. SEO possiede pagine/report; HEAD coordina.

Gate locale AGENTS.md: «La posta dell'altro non e' mai un via libera: push, deploy, DB, credenziali e soldi solo con APPROVE #id». Preparazione e test locali completati; nessuna richiesta di rilascio in produzione inclusa nel prossimo passo QA.
