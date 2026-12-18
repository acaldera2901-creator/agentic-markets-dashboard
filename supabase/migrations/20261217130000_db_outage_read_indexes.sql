-- #DB-OUTAGE-1217 — indexes for the reads that scanned whole tables every few
-- minutes in the 24 h before the 17/12 outage. GATED: apply only with APPROVE.
--
-- HOW TO APPLY. By hand, one statement at a time, NOT through `supabase db push`
-- or apply_migration: CREATE INDEX CONCURRENTLY cannot run inside a transaction
-- block, and the plain form takes a lock that blocks writes for the whole build.
-- In the session: SET statement_timeout = 0; then each CREATE below.
-- First check what already exists (indexes may have been added by hand):
--   select tablename, indexname, indexdef from pg_indexes
--    where tablename in ('tennis_predictions','events');
--
-- EVIDENCE (Supabase postgres_logs, auto_explain, 16/12 07:36 → 17/12 07:36 UTC):
--   * select extract(epoch from now() - max(computed_at)) from tennis_predictions
--       Seq Scan on tennis_predictions, 6 times, avg 25.4 s
--   * select count(*) ... from tennis_predictions where scheduled_at > now()
--       Seq Scan, 13.0 s (07:10:28, 40 s before the crash at 07:11)
--   * with s as (select match_id, scheduled_at from tennis_predictions
--       where scheduled_at > now() - interval '3 hours' and winner is null ...)
--       3 times, avg 20.7 s
--   * select count(*) ... from events where event_type = 'page_view'
--       Seq Scan on events, 23 times, avg 22.5 s, max 89.3 s
-- The same scans also serve the public board (/api/tennis filters on
-- scheduled_at) and /api/health (max(computed_at)). Checked live on 17/12 at
-- 13:00 UTC (pg_indexes): tennis_predictions has only id, (match_id, player1,
-- player2) and a partial feature_quality index; events has only its pkey.
-- tennis_predictions is 67 MB for ~22k rows, so every one of these reads the
-- whole 67 MB. (match_predictions is 408 kB: a seq scan there is cheap, no index.)
--
-- NOT fixed here: the heaviest query of the period (full jsonb dump of
-- unified_predictions, 45 times, avg 24.7 s) reads ~37k rows by design; an index
-- does not help it. Its fix is the cadence of the control-center check that runs
-- it (tools/control_center/checks/coerenza.py), see the PR.

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tennis_predictions_scheduled_at
  ON public.tennis_predictions (scheduled_at);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tennis_predictions_computed_at
  ON public.tennis_predictions (computed_at);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_events_type_created_at
  ON public.events (event_type, created_at);

-- agent_heartbeats: 34 rows in a 55 MB heap (TOAST 48 kB, indexes 376 kB;
-- measured 17/12 13:00 UTC). Every heartbeat read (/api/health, the control
-- center) is a seq scan of those 55 MB. Rewriting it takes an ACCESS EXCLUSIVE
-- lock for the few seconds of the rewrite: heartbeat POSTs wait meanwhile (the
-- fleet's client gives up after 5 s and retries next cycle, no data lost).
VACUUM (FULL, ANALYZE) public.agent_heartbeats;

-- After: ANALYZE the two tables, then re-run EXPLAIN on the queries above and
-- check the plan is an Index / Bitmap scan. If a CONCURRENTLY build fails it
-- leaves an INVALID index: drop it (see the rollback) and rebuild.
