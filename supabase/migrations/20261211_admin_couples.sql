-- ==========================================
-- ADMIN: read answers per couple (/app/admin/couples)
-- ==========================================
-- Requires 20261211_admin_stats.sql (public.is_admin()).

CREATE OR REPLACE FUNCTION public.admin_list_rooms()
RETURNS TABLE (
  room_id           UUID,
  members           JSONB,
  both_answered     BIGINT,
  last_answer_at    TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    r.id,
    COALESCE(m.members, '[]'::jsonb),
    COALESCE(s.both_answered, 0),
    s.last_answer_at
  FROM rooms r
  LEFT JOIN LATERAL (
    SELECT jsonb_agg(
      jsonb_build_object('user_id', rm.user_id, 'name', p.name, 'email', u.email)
      ORDER BY rm.joined_at
    ) AS members
    FROM room_members rm
    LEFT JOIN profiles p ON p.id = rm.user_id
    LEFT JOIN auth.users u ON u.id = rm.user_id
    WHERE rm.room_id = r.id
  ) m ON TRUE
  LEFT JOIN LATERAL (
    SELECT
      COUNT(*) FILTER (WHERE per_q.n >= 2) AS both_answered,
      MAX(per_q.last_at) AS last_answer_at
    FROM (
      SELECT COUNT(a.id) AS n, MAX(a.created_at) AS last_at
      FROM daily_questions dq
      LEFT JOIN answers a ON a.daily_question_id = dq.id
      WHERE dq.room_id = r.id
      GROUP BY dq.id
    ) per_q
  ) s ON TRUE
  ORDER BY s.last_answer_at DESC NULLS LAST, r.created_at DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_list_rooms() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_rooms() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_room_answers(p_room_id UUID)
RETURNS TABLE (
  daily_question_id UUID,
  date_key          DATE,
  question_text     TEXT,
  category          TEXT,
  answers           JSONB
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    dq.id,
    dq.date_key,
    q.text,
    q.category,
    COALESCE(ans.items, '[]'::jsonb)
  FROM daily_questions dq
  JOIN questions q ON q.id = dq.question_id
  LEFT JOIN LATERAL (
    SELECT jsonb_agg(
      jsonb_build_object(
        'user_id', a.user_id,
        'name', p.name,
        'answer_text', a.answer_text,
        'created_at', a.created_at
      )
      ORDER BY a.created_at
    ) AS items
    FROM answers a
    LEFT JOIN profiles p ON p.id = a.user_id
    WHERE a.daily_question_id = dq.id
  ) ans ON TRUE
  WHERE dq.room_id = p_room_id
    AND ans.items IS NOT NULL
  ORDER BY dq.date_key DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_room_answers(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_room_answers(UUID) TO authenticated;
