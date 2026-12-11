-- Grant initial admin access only through the database owner, never via signup.
CREATE TABLE public.campus_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE public.campus_access_requests (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  requested_role public.timetable_role NOT NULL,
  student_level integer,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  CHECK ((requested_role = 'student' AND student_level IS NOT NULL AND student_level IN (100,200,300,400))
    OR (requested_role <> 'student' AND student_level IS NULL))
);
--> statement-breakpoint
ALTER TABLE public.campus_admins ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE public.campus_access_requests ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.campus_admins, public.campus_access_requests FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
GRANT ALL ON public.campus_admins, public.campus_access_requests TO service_role;
--> statement-breakpoint
-- Signup metadata can create a request, but cannot grant any role.
CREATE FUNCTION public.campus_record_signup_request()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE wanted text := NEW.raw_user_meta_data ->> 'campus_requested_role';
        level_text text := NEW.raw_user_meta_data ->> 'campus_requested_level';
BEGIN
  IF wanted IN ('student','lecturer','officer')
    AND (wanted <> 'student' OR level_text IN ('100','200','300','400')) THEN
    INSERT INTO public.campus_access_requests(user_id, requested_role, student_level)
    VALUES (NEW.id, wanted::public.timetable_role, CASE WHEN wanted = 'student' THEN level_text::integer END)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.campus_record_signup_request() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE TRIGGER campus_record_signup_request AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.campus_record_signup_request();
--> statement-breakpoint
CREATE FUNCTION public.campus_request_access(p_role public.timetable_role, p_level integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = uid AND u.email_confirmed_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Confirm your email first' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = uid) THEN
    RAISE EXCEPTION 'An assigned role already exists' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.campus_access_requests AS requests(user_id, requested_role, student_level)
  VALUES (uid, p_role, p_level)
  ON CONFLICT (user_id) DO UPDATE
    SET requested_role = EXCLUDED.requested_role, student_level = EXCLUDED.student_level,
        status = 'pending', requested_at = now(), reviewed_at = NULL
    WHERE requests.status <> 'approved';
END;
$$;
--> statement-breakpoint
CREATE FUNCTION public.campus_access_status()
RETURNS TABLE(is_admin boolean, requested_role public.timetable_role, student_level integer, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS(SELECT 1 FROM public.campus_admins a JOIN auth.users u ON u.id=a.user_id
                WHERE a.user_id=auth.uid() AND u.email_confirmed_at IS NOT NULL), r.requested_role, r.student_level, r.status
  FROM (SELECT auth.uid() uid) s LEFT JOIN public.campus_access_requests r ON r.user_id=s.uid
  WHERE s.uid IS NOT NULL;
$$;
--> statement-breakpoint
CREATE FUNCTION public.campus_admin_queue()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.campus_admins a JOIN auth.users u ON u.id=a.user_id
                WHERE a.user_id=auth.uid() AND u.email_confirmed_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'requests', COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'user_id', r.user_id, 'email', u.email, 'role', r.requested_role,
      'level', r.student_level, 'requested_at', r.requested_at) ORDER BY r.requested_at)
      FROM public.campus_access_requests r JOIN auth.users u ON u.id=r.user_id
      WHERE r.status='pending' AND u.email_confirmed_at IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id=r.user_id)), '[]'::jsonb),
    'lecturers', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name) ORDER BY l.name)
      FROM public.lecturers l WHERE l.user_id IS NULL), '[]'::jsonb)
  );
END;
$$;
--> statement-breakpoint
CREATE FUNCTION public.campus_review_request(p_user uuid, p_approve boolean, p_lecturer uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE req public.campus_access_requests%ROWTYPE;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.campus_admins a JOIN auth.users u ON u.id=a.user_id
                WHERE a.user_id=auth.uid() AND u.email_confirmed_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF p_approve IS NULL OR p_user=auth.uid() THEN
    RAISE EXCEPTION 'An admin must review another account' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO req FROM public.campus_access_requests r WHERE r.user_id=p_user FOR UPDATE;
  IF NOT FOUND OR req.status <> 'pending' THEN RAISE EXCEPTION 'Request is not pending'; END IF;
  IF p_approve THEN
    IF NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=p_user AND u.email_confirmed_at IS NOT NULL) THEN
      RAISE EXCEPTION 'Applicant has not confirmed their email';
    END IF;
    IF req.requested_role='lecturer' THEN
      IF p_lecturer IS NULL THEN RAISE EXCEPTION 'Select the verified lecturer profile'; END IF;
      UPDATE public.lecturers SET user_id=p_user WHERE id=p_lecturer AND user_id IS NULL;
      IF NOT FOUND THEN RAISE EXCEPTION 'Lecturer profile is already linked or unavailable'; END IF;
    ELSIF p_lecturer IS NOT NULL THEN RAISE EXCEPTION 'Only lecturer requests can link a profile';
    END IF;
    INSERT INTO public.user_roles(user_id,role,level)
    VALUES (p_user,req.requested_role,req.student_level);
  END IF;
  UPDATE public.campus_access_requests SET status=CASE WHEN p_approve THEN 'approved' ELSE 'declined' END,
    reviewed_at=now() WHERE user_id=p_user;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.campus_request_access(public.timetable_role,integer) FROM PUBLIC, anon;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.campus_access_status() FROM PUBLIC, anon;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.campus_admin_queue() FROM PUBLIC, anon;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.campus_review_request(uuid,boolean,uuid) FROM PUBLIC, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.campus_request_access(public.timetable_role,integer) TO authenticated;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.campus_access_status() TO authenticated;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.campus_admin_queue() TO authenticated;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.campus_review_request(uuid,boolean,uuid) TO authenticated;
