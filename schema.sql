-- =====================================================================
-- ClassWatch AI — full database schema (portable Supabase setup)
--
-- HOW TO USE (own Supabase project, run app locally without Lovable):
--   1. Create a project at supabase.com with your own e-mail.
--   2. Open SQL Editor → paste this whole file → Run.
--   3. Auth → Users → "Add user" (Auto Confirm) for each demo account
--      listed at the bottom of this file, password Demo@12345.
--   4. Run the SEED block at the bottom (fills institutes/departments/
--      classrooms, then maps the auth users to profiles + user_roles).
--   5. Copy Project URL + publishable(anon) key + service_role key into
--      a local .env (see bottom), then: npm install && npm run dev
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Schemas & enums
-- ---------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private;

DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('inspecting_officer', 'institute_head', 'trainer');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.flag_color AS ENUM ('green', 'yellow', 'red');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.session_status AS ENUM ('scheduled', 'active', 'ended', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------------------
-- 1. Directory tables
-- ---------------------------------------------------------------------
CREATE TABLE public.institutes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL,
  city text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.institutes TO authenticated;
GRANT ALL ON public.institutes TO service_role;
ALTER TABLE public.institutes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "directory readable by signed in users"
  ON public.institutes FOR SELECT TO authenticated USING (true);

CREATE TABLE public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.departments TO authenticated;
GRANT ALL ON public.departments TO service_role;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "departments readable by signed in users"
  ON public.departments FOR SELECT TO authenticated USING (true);

CREATE TABLE public.classrooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  name text NOT NULL,
  capacity integer NOT NULL DEFAULT 30,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.classrooms TO authenticated;
GRANT ALL ON public.classrooms TO service_role;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "classrooms readable by signed in users"
  ON public.classrooms FOR SELECT TO authenticated USING (true);

-- ---------------------------------------------------------------------
-- 2. Identity: profiles + roles (roles NEVER live on profiles)
-- ---------------------------------------------------------------------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  institute_id uuid REFERENCES public.institutes(id) ON DELETE CASCADE,
  classroom_id uuid REFERENCES public.classrooms(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security-definer helpers live in `private` so they are not callable
-- through the Data API by end users.
CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION private.is_officer(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'inspecting_officer');
$$;

CREATE OR REPLACE FUNCTION private.user_institute_id(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT institute_id FROM public.user_roles WHERE user_id = _user_id AND institute_id IS NOT NULL LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.user_classroom_id(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT classroom_id FROM public.user_roles WHERE user_id = _user_id AND classroom_id IS NOT NULL LIMIT 1;
$$;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA private FROM anon, authenticated;

CREATE POLICY "profiles readable by self or officer"
  ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR private.is_officer(auth.uid()));
CREATE POLICY "users insert own profile"
  ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY "users update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY "roles readable by self or officer"
  ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR private.is_officer(auth.uid()));

-- ---------------------------------------------------------------------
-- 3. Sessions, captured frames, AI analysis
-- ---------------------------------------------------------------------
CREATE TABLE public.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id),
  department_id uuid NOT NULL REFERENCES public.departments(id),
  institute_id uuid NOT NULL REFERENCES public.institutes(id),
  trainer_id uuid,
  trainer_name text NOT NULL DEFAULT '',
  session_date date NOT NULL DEFAULT CURRENT_DATE,
  started_at timestamptz,
  ended_at timestamptz,
  status public.session_status NOT NULL DEFAULT 'active',
  topic text,
  remarks text,
  images_captured integer NOT NULL DEFAULT 0,
  images_expected integer NOT NULL DEFAULT 13,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.sessions TO authenticated;
GRANT ALL ON public.sessions TO service_role;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sessions scoped read" ON public.sessions FOR SELECT TO authenticated
  USING (
    private.is_officer(auth.uid())
    OR institute_id = private.user_institute_id(auth.uid())
    OR classroom_id = private.user_classroom_id(auth.uid())
  );
CREATE POLICY "trainer creates own sessions" ON public.sessions FOR INSERT TO authenticated
  WITH CHECK (classroom_id = private.user_classroom_id(auth.uid()));
CREATE POLICY "trainer updates own sessions" ON public.sessions FOR UPDATE TO authenticated
  USING (classroom_id = private.user_classroom_id(auth.uid()))
  WITH CHECK (classroom_id = private.user_classroom_id(auth.uid()));

CREATE TABLE public.session_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  sequence integer NOT NULL,
  image_url text NOT NULL,           -- storage path: <classroom_id>/<session_id>/<seq>.jpg
  captured_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.session_images TO authenticated;
GRANT ALL ON public.session_images TO service_role;
ALTER TABLE public.session_images ENABLE ROW LEVEL SECURITY;
CREATE POLICY "images scoped read" ON public.session_images FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sessions s WHERE s.id = session_id AND (
      private.is_officer(auth.uid())
      OR s.institute_id = private.user_institute_id(auth.uid())
      OR s.classroom_id = private.user_classroom_id(auth.uid()))
  ));
CREATE POLICY "trainer adds images" ON public.session_images FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.sessions s
    WHERE s.id = session_id AND s.classroom_id = private.user_classroom_id(auth.uid())
  ));

CREATE TABLE public.image_analysis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  image_id uuid REFERENCES public.session_images(id) ON DELETE SET NULL,
  sequence integer NOT NULL,
  trainer_present boolean NOT NULL DEFAULT false,
  student_count integer NOT NULL DEFAULT 0,
  objects jsonb NOT NULL DEFAULT '[]'::jsonb,
  activity_note text NOT NULL DEFAULT '',
  captured_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.image_analysis TO authenticated;
GRANT ALL ON public.image_analysis TO service_role;
ALTER TABLE public.image_analysis ENABLE ROW LEVEL SECURITY;
CREATE POLICY "analysis scoped read" ON public.image_analysis FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sessions s WHERE s.id = session_id AND (
      private.is_officer(auth.uid())
      OR s.institute_id = private.user_institute_id(auth.uid())
      OR s.classroom_id = private.user_classroom_id(auth.uid()))
  ));
CREATE POLICY "trainer adds analysis" ON public.image_analysis FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.sessions s
    WHERE s.id = session_id AND s.classroom_id = private.user_classroom_id(auth.uid())
  ));

-- ---------------------------------------------------------------------
-- 4. Reports (soft delete by officers only)
-- ---------------------------------------------------------------------
CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  institute_id uuid NOT NULL REFERENCES public.institutes(id),
  department_id uuid NOT NULL REFERENCES public.departments(id),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id),
  report_date date NOT NULL DEFAULT CURRENT_DATE,
  trainer_presence_pct numeric NOT NULL DEFAULT 0,
  avg_attendance numeric NOT NULL DEFAULT 0,
  max_attendance integer NOT NULL DEFAULT 0,
  min_attendance integer NOT NULL DEFAULT 0,
  objects_detected text[] NOT NULL DEFAULT '{}',
  activity_summary text NOT NULL DEFAULT '',
  performance_score integer NOT NULL DEFAULT 0,
  flag public.flag_color NOT NULL DEFAULT 'yellow',
  ai_remarks text NOT NULL DEFAULT '',
  reasons text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
GRANT SELECT, UPDATE ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reports scoped read" ON public.reports FOR SELECT TO authenticated
  USING (
    private.is_officer(auth.uid())
    OR (deleted_at IS NULL AND (
        institute_id = private.user_institute_id(auth.uid())
        OR classroom_id = private.user_classroom_id(auth.uid())))
  );
CREATE POLICY "officers can soft delete reports" ON public.reports FOR UPDATE TO authenticated
  USING (private.is_officer(auth.uid())) WITH CHECK (private.is_officer(auth.uid()));

-- ---------------------------------------------------------------------
-- 5. Notifications
-- ---------------------------------------------------------------------
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institute_id uuid REFERENCES public.institutes(id) ON DELETE CASCADE,
  session_id uuid REFERENCES public.sessions(id) ON DELETE CASCADE,
  audience public.app_role,
  type text NOT NULL,
  title text NOT NULL,
  message text NOT NULL DEFAULT '',
  flag public.flag_color,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notifications scoped read" ON public.notifications FOR SELECT TO authenticated
  USING (private.is_officer(auth.uid()) OR institute_id = private.user_institute_id(auth.uid()));
CREATE POLICY "notifications scoped update" ON public.notifications FOR UPDATE TO authenticated
  USING (private.is_officer(auth.uid()) OR institute_id = private.user_institute_id(auth.uid()))
  WITH CHECK (private.is_officer(auth.uid()) OR institute_id = private.user_institute_id(auth.uid()));

-- ---------------------------------------------------------------------
-- 6. Storage: private bucket for captured classroom frames
--    Object path convention: <classroom_id>/<session_id>/<sequence>.jpg
-- ---------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('classroom-images', 'classroom-images', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "classroom images scoped read"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'classroom-images' AND (
      private.is_officer(auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.classrooms c
        WHERE c.id::text = (storage.foldername(name))[1]
          AND (c.institute_id = private.user_institute_id(auth.uid())
               OR c.id = private.user_classroom_id(auth.uid()))
      )
    )
  );
-- Uploads are performed server-side with the service role key (bypasses RLS).

-- =====================================================================
-- 7. SEED — directory data
-- =====================================================================
INSERT INTO public.institutes (name, code, city) VALUES
  ('Delhi Training Institute', 'DEL', 'New Delhi'),
  ('Hyderabad Training Institute', 'HYD', 'Hyderabad');

INSERT INTO public.departments (institute_id, name, code)
SELECT i.id, d.name, d.code
FROM public.institutes i
CROSS JOIN (VALUES ('Computer Science','CSE'), ('Electronics','ECE')) AS d(name, code);

INSERT INTO public.classrooms (department_id, institute_id, name, capacity)
SELECT d.id, d.institute_id, d.code || ' Lab 1', 30 FROM public.departments d;

-- =====================================================================
-- 8. SEED — link auth users to profiles + roles
--    Create these users first in Auth → Users (Auto Confirm ON),
--    password Demo@12345:
--      officer@monitor.gov
--      head.del@monitor.gov          head.hyd@monitor.gov
--      trainer.del.cse@monitor.gov   trainer.del.ece@monitor.gov
--      trainer.hyd.cse@monitor.gov   trainer.hyd.ece@monitor.gov
-- =====================================================================
INSERT INTO public.profiles (id, email, full_name)
SELECT u.id, u.email, split_part(u.email, '@', 1)
FROM auth.users u
WHERE u.email LIKE '%@monitor.gov'
ON CONFLICT (id) DO NOTHING;

-- Inspecting officer (national scope)
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'inspecting_officer' FROM auth.users WHERE email = 'officer@monitor.gov'
ON CONFLICT DO NOTHING;

-- Institute heads
INSERT INTO public.user_roles (user_id, role, institute_id)
SELECT u.id, 'institute_head', i.id
FROM auth.users u
JOIN public.institutes i
  ON i.code = upper(split_part(split_part(u.email, '@', 1), '.', 2))
WHERE u.email LIKE 'head.%@monitor.gov'
ON CONFLICT DO NOTHING;

-- Trainers (one classroom each)
INSERT INTO public.user_roles (user_id, role, institute_id, classroom_id)
SELECT u.id, 'trainer', c.institute_id, c.id
FROM auth.users u
JOIN public.institutes i
  ON i.code = upper(split_part(split_part(u.email, '@', 1), '.', 2))
JOIN public.departments d
  ON d.institute_id = i.id
 AND d.code = upper(split_part(split_part(u.email, '@', 1), '.', 3))
JOIN public.classrooms c ON c.department_id = d.id
WHERE u.email LIKE 'trainer.%@monitor.gov'
ON CONFLICT DO NOTHING;

-- =====================================================================
-- 9. Local .env for running the app on your own machine
-- ---------------------------------------------------------------------
-- VITE_SUPABASE_URL=https://<your-ref>.supabase.co
-- VITE_SUPABASE_PUBLISHABLE_KEY=<anon / publishable key>
-- VITE_SUPABASE_PROJECT_ID=<your-ref>
-- SUPABASE_URL=https://<your-ref>.supabase.co
-- SUPABASE_PUBLISHABLE_KEY=<anon / publishable key>
-- SUPABASE_SERVICE_ROLE_KEY=<service role key — server only, never commit>
-- LOVABLE_API_KEY=<AI gateway key, or swap src/lib/ai.server.ts to your own provider>
--
-- Then: npm install && npm run dev
-- =====================================================================
