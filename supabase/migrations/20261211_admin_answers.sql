-- ==========================================
-- ADMIN: read users and their answers (/app/admin/users)
-- ==========================================
-- Requires 20261211_admin_stats.sql (public.admins, public.is_admin()).

CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE (
  user_id         UUID,
  email           TEXT,
  name            TEXT,
  created_at      TIMESTAMPTZ,
  last_sign_in_at TIMESTAMPTZ,
  room_id         UUID,
  partner_id      UUID,
  partner_name    TEXT,
  answer_count    BIGINT,
  last_answer_at  TIMESTAMPTZ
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
    u.id,
    u.email::TEXT,
    p.name,
    u.created_at,
    u.last_sign_in_at,
    rm.room_id,
    partner.user_id,
    pp.name,
    COALESCE(a.n, 0),
    a.last_at
  FROM auth.users u
  LEFT JOIN profiles p ON p.id = u.id
  LEFT JOIN LATERAL (
    -- Nothing enforces one room per user, so show the most recently joined one.
    SELECT m.room_id
    FROM room_members m
    WHERE m.user_id = u.id
    ORDER BY m.joined_at DESC NULLS LAST
    LIMIT 1
  ) rm ON TRUE
  LEFT JOIN LATERAL (
    SELECT m.user_id
    FROM room_members m
    WHERE m.room_id = rm.room_id AND m.user_id <> u.id
    ORDER BY m.joined_at DESC NULLS LAST
    LIMIT 1
  ) partner ON TRUE
  LEFT JOIN profiles pp ON pp.id = partner.user_id
  LEFT JOIN LATERAL (
    SELECT COUNT(*) AS n, MAX(ans.created_at) AS last_at
    FROM answers ans
    WHERE ans.user_id = u.id
  ) a ON TRUE
  ORDER BY a.last_at DESC NULLS LAST, u.created_at DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_list_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_user_answers(p_user_id UUID)
RETURNS TABLE (
  answer_id           UUID,
  date_key            DATE,
  question_text       TEXT,
  category            TEXT,
  answer_text         TEXT,
  created_at          TIMESTAMPTZ,
  partner_name        TEXT,
  partner_answer_text TEXT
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
    a.id,
    dq.date_key,
    q.text,
    q.category,
    a.answer_text,
    a.created_at,
    pa.name,
    pa.answer_text
  FROM answers a
  JOIN daily_questions dq ON dq.id = a.daily_question_id
  JOIN questions q ON q.id = dq.question_id
  LEFT JOIN LATERAL (
    -- Whoever else answered that day's question, not necessarily the current partner.
    SELECT other.answer_text, op.name
    FROM answers other
    LEFT JOIN profiles op ON op.id = other.user_id
    WHERE other.daily_question_id = a.daily_question_id AND other.user_id <> a.user_id
    ORDER BY other.created_at
    LIMIT 1
  ) pa ON TRUE
  WHERE a.user_id = p_user_id
  ORDER BY dq.date_key DESC, a.created_at DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_user_answers(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_user_answers(UUID) TO authenticated;
