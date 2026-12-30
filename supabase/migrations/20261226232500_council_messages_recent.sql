-- Production's recent-message feed repeatedly reads the newest rows.
-- Run as a standalone statement so the council can keep accepting writes.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_council_messages_created_at
  ON public.council_messages (created_at DESC);
