-- ENUMS
CREATE TYPE public.app_role AS ENUM ('inspecting_officer', 'institute_head', 'trainer');
CREATE TYPE public.flag_color AS ENUM ('green', 'yellow', 'red');
CREATE TYPE public.session_status AS ENUM ('scheduled', 'active', 'ended', 'completed');

-- INSTITUTES
CREATE TABLE public.institutes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  city text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.institutes TO authenticated;
GRANT ALL ON public.institutes TO service_role;
ALTER TABLE public.institutes ENABLE ROW LEVEL SECURITY;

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

-- PROFILES
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ROLES
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  institute_id uuid REFERENCES public.institutes(id) ON DELETE CASCADE,
  classroom_id uuid REFERENCES public.classrooms(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- HELPER FUNCTIONS
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION public.is_officer(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'inspecting_officer');
$$;

CREATE OR REPLACE FUNCTION public.user_institute_id(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT institute_id FROM public.user_roles WHERE user_id = _user_id AND institute_id IS NOT NULL LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.user_classroom_id(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT classroom_id FROM public.user_roles WHERE user_id = _user_id AND classroom_id IS NOT NULL LIMIT 1;
$$;

-- SESSIONS
CREATE TABLE public.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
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
CREATE INDEX sessions_classroom_date_idx ON public.sessions (classroom_id, session_date DESC);
GRANT SELECT, INSERT, UPDATE ON public.sessions TO authenticated;
GRANT ALL ON public.sessions TO service_role;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;

-- IMAGES
CREATE TABLE public.session_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  sequence integer NOT NULL,
  image_url text NOT NULL,
  captured_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, sequence)
);
GRANT SELECT, INSERT ON public.session_images TO authenticated;
GRANT ALL ON public.session_images TO service_role;
ALTER TABLE public.session_images ENABLE ROW LEVEL SECURITY;

-- AI ANALYSIS
CREATE TABLE public.image_analysis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  image_id uuid REFERENCES public.session_images(id) ON DELETE CASCADE,
  sequence integer NOT NULL,
  trainer_present boolean NOT NULL DEFAULT false,
  student_count integer NOT NULL DEFAULT 0,
  objects jsonb NOT NULL DEFAULT '[]'::jsonb,
  activity_note text NOT NULL DEFAULT '',
  captured_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX image_analysis_session_idx ON public.image_analysis (session_id, sequence);
GRANT SELECT, INSERT ON public.image_analysis TO authenticated;
GRANT ALL ON public.image_analysis TO service_role;
ALTER TABLE public.image_analysis ENABLE ROW LEVEL SECURITY;

-- REPORTS
CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL UNIQUE REFERENCES public.sessions(id) ON DELETE CASCADE,
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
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
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reports_institute_date_idx ON public.reports (institute_id, report_date DESC);
GRANT SELECT, INSERT ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- NOTIFICATIONS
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

-- POLICIES
CREATE POLICY "directory readable by signed in users" ON public.institutes FOR SELECT TO authenticated USING (true);
CREATE POLICY "departments readable by signed in users" ON public.departments FOR SELECT TO authenticated USING (true);
CREATE POLICY "classrooms readable by signed in users" ON public.classrooms FOR SELECT TO authenticated USING (true);

CREATE POLICY "profiles readable by signed in users" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY "users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY "roles readable by signed in users" ON public.user_roles FOR SELECT TO authenticated USING (true);

CREATE POLICY "sessions scoped read" ON public.sessions FOR SELECT TO authenticated
USING (
  public.is_officer(auth.uid())
  OR institute_id = public.user_institute_id(auth.uid())
  OR classroom_id = public.user_classroom_id(auth.uid())
);
CREATE POLICY "trainer creates own sessions" ON public.sessions FOR INSERT TO authenticated
WITH CHECK (classroom_id = public.user_classroom_id(auth.uid()));
CREATE POLICY "trainer updates own sessions" ON public.sessions FOR UPDATE TO authenticated
USING (classroom_id = public.user_classroom_id(auth.uid()))
WITH CHECK (classroom_id = public.user_classroom_id(auth.uid()));

CREATE POLICY "images scoped read" ON public.session_images FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.sessions s WHERE s.id = session_id AND (
    public.is_officer(auth.uid())
    OR s.institute_id = public.user_institute_id(auth.uid())
    OR s.classroom_id = public.user_classroom_id(auth.uid())
  )
));
CREATE POLICY "trainer adds images" ON public.session_images FOR INSERT TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM public.sessions s WHERE s.id = session_id AND s.classroom_id = public.user_classroom_id(auth.uid())
));

CREATE POLICY "analysis scoped read" ON public.image_analysis FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.sessions s WHERE s.id = session_id AND (
    public.is_officer(auth.uid())
    OR s.institute_id = public.user_institute_id(auth.uid())
    OR s.classroom_id = public.user_classroom_id(auth.uid())
  )
));
CREATE POLICY "trainer adds analysis" ON public.image_analysis FOR INSERT TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM public.sessions s WHERE s.id = session_id AND s.classroom_id = public.user_classroom_id(auth.uid())
));

CREATE POLICY "reports scoped read" ON public.reports FOR SELECT TO authenticated
USING (
  public.is_officer(auth.uid())
  OR institute_id = public.user_institute_id(auth.uid())
  OR classroom_id = public.user_classroom_id(auth.uid())
);

CREATE POLICY "notifications scoped read" ON public.notifications FOR SELECT TO authenticated
USING (
  public.is_officer(auth.uid())
  OR institute_id = public.user_institute_id(auth.uid())
);
CREATE POLICY "notifications scoped update" ON public.notifications FOR UPDATE TO authenticated
USING (
  public.is_officer(auth.uid())
  OR institute_id = public.user_institute_id(auth.uid())
)
WITH CHECK (
  public.is_officer(auth.uid())
  OR institute_id = public.user_institute_id(auth.uid())
);