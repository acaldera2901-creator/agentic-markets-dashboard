-- #PROMOTER-LANDING-1230. Read only. $1 inclusive and $2 exclusive timestamps, explicitly in UTC.
-- One row per promoter link (/start/<promoter>): the promoter is the utm_source of the journey.
-- landing_views and button_arrivals are page loads (aggregate, bots with a known UA excluded), not people.
-- Accounts are those created in the window; paid = a Shopify or PayGate payment recorded up to $2.
WITH views AS (
 SELECT meta->>'utm_source' AS promoter,
   count(*) FILTER (WHERE meta->>'path' = '/start/' || (meta->>'utm_source')) AS landing_views,
   count(*) FILTER (WHERE meta->>'path' = '/plans') AS button_arrivals
 FROM events
 WHERE event_type='page_view' AND created_at >= $1::timestamptz AND created_at < $2::timestamptz
   AND meta->>'utm_source' IS NOT NULL
   AND COALESCE(meta->>'internal','false') <> 'true' AND COALESCE(meta->>'test','false') <> 'true'
 GROUP BY 1
), accounts AS (
 SELECT p.acquisition->>'utm_source' AS promoter, p.activated_at,
   EXISTS (SELECT 1 FROM shopify_events s WHERE LOWER(TRIM(s.identifier)) = LOWER(TRIM(p.identifier))
     AND s.event_type='orders/paid' AND s.processed_at < $2::timestamptz)
   OR EXISTS (SELECT 1 FROM paygate_orders o WHERE LOWER(TRIM(o.identifier)) = LOWER(TRIM(p.identifier))
     AND o.granted_at < $2::timestamptz) AS paid
 FROM profiles p
 WHERE p.created_at >= $1::timestamptz AND p.created_at < $2::timestamptz
   AND p.plan <> 'admin_full' AND COALESCE(p.acquisition->>'traffic_type','') NOT IN ('internal','test')
), signups AS (
 SELECT promoter, count(*) AS registered, count(*) FILTER (WHERE activated_at < $2::timestamptz) AS activated,
   count(*) FILTER (WHERE paid) AS paying
 FROM accounts WHERE promoter IS NOT NULL GROUP BY 1
)
SELECT v.promoter, v.landing_views, v.button_arrivals, COALESCE(s.registered,0) AS registered,
 COALESCE(s.activated,0) AS activated, COALESCE(s.paying,0) AS paying
FROM views v LEFT JOIN signups s USING (promoter)
WHERE v.landing_views > 0 ORDER BY v.landing_views DESC;
