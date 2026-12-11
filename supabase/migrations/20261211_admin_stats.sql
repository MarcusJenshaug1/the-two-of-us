-- ==========================================
-- ADMIN: aggregated usage stats for /app/admin
-- ==========================================
-- Admin membership lives in its own table (not a column on profiles),
-- because users may update their own profile row. RLS is enabled with
-- no policies, so the table is unreachable through the API; it is only
-- read via the SECURITY DEFINER functions below.

CREATE TABLE IF NOT EXISTS public.admins (
  user_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admins FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid());
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Returns only counts. No names, emails or user content leave the database.
CREATE OR REPLACE FUNCTION public.admin_stats(days_param INT DEFAULT 30)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_days  INT := LEAST(GREATEST(COALESCE(days_param, 30), 7), 365);
  v_today DATE := (now() AT TIME ZONE 'Europe/Oslo')::date;
  -- Daily questions roll over at 06:00 Oslo time, not midnight.
  v_question_day DATE := (now() AT TIME ZONE 'Europe/Oslo' - INTERVAL '6 hours')::date;
  v_from  DATE;
  v_result JSONB;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  v_from := v_today - (v_days - 1);

  WITH activity AS (
    SELECT user_id, created_at FROM answers
    UNION ALL SELECT user_id, created_at FROM messages
    UNION ALL SELECT user_id, created_at FROM reactions
    UNION ALL SELECT user_id, created_at FROM mood_checkins
    UNION ALL SELECT user_id, created_at FROM daily_logs
    UNION ALL SELECT created_by, created_at FROM memories
    UNION ALL SELECT created_by, created_at FROM milestones
    UNION ALL SELECT created_by, created_at FROM shared_events
    UNION ALL SELECT created_by, created_at FROM shared_tasks
    UNION ALL SELECT created_by, created_at FROM date_completions
    UNION ALL SELECT sender_id, created_at FROM nudges
    UNION ALL SELECT sender_id, created_at FROM answer_nudges
  ),
  activity_local AS (
    SELECT user_id, (created_at AT TIME ZONE 'Europe/Oslo')::date AS d
    FROM activity
    WHERE created_at >= (v_from::timestamp AT TIME ZONE 'Europe/Oslo') - INTERVAL '1 day'
  ),
  room_sizes AS (
    SELECT rm.room_id, COUNT(*) AS members
    FROM room_members rm
    GROUP BY rm.room_id
  ),
  days AS (
    SELECT generate_series(v_from, v_today, INTERVAL '1 day')::date AS d
  ),
  signups AS (
    SELECT (created_at AT TIME ZONE 'Europe/Oslo')::date AS d, COUNT(*) AS n
    FROM auth.users
    WHERE created_at >= (v_from::timestamp AT TIME ZONE 'Europe/Oslo')
    GROUP BY 1
  ),
  answers_daily AS (
    SELECT (created_at AT TIME ZONE 'Europe/Oslo')::date AS d, COUNT(*) AS n
    FROM answers
    WHERE created_at >= (v_from::timestamp AT TIME ZONE 'Europe/Oslo')
    GROUP BY 1
  ),
  active_daily AS (
    SELECT d, COUNT(DISTINCT user_id) AS n
    FROM activity_local
    WHERE d >= v_from
    GROUP BY d
  ),
  both_answered_today AS (
    SELECT COUNT(*) AS n
    FROM daily_questions dq
    WHERE dq.date_key = v_question_day
      AND (SELECT COUNT(DISTINCT a.user_id) FROM answers a WHERE a.daily_question_id = dq.id) >= 2
  ),
  since AS (
    SELECT (v_from::timestamp AT TIME ZONE 'Europe/Oslo') AS ts
  )
  SELECT jsonb_build_object(
    'days', v_days,
    'generated_at', now(),
    'totals', jsonb_build_object(
      'users',            (SELECT COUNT(*) FROM auth.users),
      'rooms',            (SELECT COUNT(*) FROM room_sizes),
      'paired_rooms',     (SELECT COUNT(*) FROM room_sizes WHERE members = 2),
      'solo_rooms',       (SELECT COUNT(*) FROM room_sizes WHERE members = 1),
      'answers',          (SELECT COUNT(*) FROM answers),
      'memories',         (SELECT COUNT(*) FROM memories),
      'push_users',       (SELECT COUNT(DISTINCT user_id) FROM push_subscriptions),
      'active_today',     (SELECT COUNT(DISTINCT user_id) FROM activity_local WHERE d = v_today),
      'active_7d',        (SELECT COUNT(DISTINCT user_id) FROM activity_local WHERE d > v_today - 7),
      'active_period',    (SELECT COUNT(DISTINCT user_id) FROM activity_local WHERE d >= v_from),
      'signups_period',   (SELECT COALESCE(SUM(n), 0) FROM signups),
      'both_answered_today', (SELECT n FROM both_answered_today)
    ),
    'daily', (
      SELECT jsonb_agg(jsonb_build_object(
        'date',    days.d,
        'signups', COALESCE(s.n, 0),
        'active',  COALESCE(ad.n, 0),
        'answers', COALESCE(an.n, 0)
      ) ORDER BY days.d)
      FROM days
      LEFT JOIN signups s        ON s.d = days.d
      LEFT JOIN active_daily ad  ON ad.d = days.d
      LEFT JOIN answers_daily an ON an.d = days.d
    ),
    'features', jsonb_build_object(
      'answers',          (SELECT COUNT(*) FROM answers, since WHERE created_at >= since.ts),
      'messages',         (SELECT COUNT(*) FROM messages, since WHERE created_at >= since.ts),
      'reactions',        (SELECT COUNT(*) FROM reactions, since WHERE created_at >= since.ts),
      'mood_checkins',    (SELECT COUNT(*) FROM mood_checkins, since WHERE created_at >= since.ts),
      'daily_logs',       (SELECT COUNT(*) FROM daily_logs, since WHERE created_at >= since.ts),
      'memories',         (SELECT COUNT(*) FROM memories, since WHERE created_at >= since.ts),
      'milestones',       (SELECT COUNT(*) FROM milestones, since WHERE created_at >= since.ts),
      'shared_events',    (SELECT COUNT(*) FROM shared_events, since WHERE created_at >= since.ts),
      'shared_tasks',     (SELECT COUNT(*) FROM shared_tasks, since WHERE created_at >= since.ts),
      'date_completions', (SELECT COUNT(*) FROM date_completions, since WHERE created_at >= since.ts),
      'nudges',           (SELECT COUNT(*) FROM nudges, since WHERE created_at >= since.ts),
      'answer_nudges',    (SELECT COUNT(*) FROM answer_nudges, since WHERE created_at >= since.ts)
    )
  ) INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_stats(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_stats(INT) TO authenticated;

-- Only a confirmed account may be seeded: sign-up via OTP creates an
-- unconfirmed auth.users row for any address someone types in.
DO $$
DECLARE
  v_user_id UUID;
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = 'marcus@jenshaug.no'
    AND email_confirmed_at IS NOT NULL;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No confirmed user with email marcus@jenshaug.no; admin not seeded';
  END IF;

  INSERT INTO public.admins (user_id) VALUES (v_user_id)
  ON CONFLICT (user_id) DO NOTHING;
END;
$$;
