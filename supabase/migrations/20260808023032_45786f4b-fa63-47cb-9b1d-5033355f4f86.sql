-- 1. private schema for RLS helper functions (not exposed via the Data API)
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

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

REVOKE ALL ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_officer(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.user_institute_id(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.user_classroom_id(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_officer(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.user_institute_id(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.user_classroom_id(uuid) TO authenticated, service_role;

-- 2. repoint every policy at the private helpers
DROP POLICY IF EXISTS "sessions scoped read" ON public.sessions;
CREATE POLICY "sessions scoped read" ON public.sessions FOR SELECT TO authenticated
USING (private.is_officer(auth.uid()) OR institute_id = private.user_institute_id(auth.uid()) OR classroom_id = private.user_classroom_id(auth.uid()));

DROP POLICY IF EXISTS "trainer creates own sessions" ON public.sessions;
CREATE POLICY "trainer creates own sessions" ON public.sessions FOR INSERT TO authenticated
WITH CHECK (classroom_id = private.user_classroom_id(auth.uid()));

DROP POLICY IF EXISTS "trainer updates own sessions" ON public.sessions;
CREATE POLICY "trainer updates own sessions" ON public.sessions FOR UPDATE TO authenticated
USING (classroom_id = private.user_classroom_id(auth.uid()))
WITH CHECK (classroom_id = private.user_classroom_id(auth.uid()));

DROP POLICY IF EXISTS "images scoped read" ON public.session_images;
CREATE POLICY "images scoped read" ON public.session_images FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = session_images.session_id
  AND (private.is_officer(auth.uid()) OR s.institute_id = private.user_institute_id(auth.uid()) OR s.classroom_id = private.user_classroom_id(auth.uid()))));

DROP POLICY IF EXISTS "trainer adds images" ON public.session_images;
CREATE POLICY "trainer adds images" ON public.session_images FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = session_images.session_id AND s.classroom_id = private.user_classroom_id(auth.uid())));

DROP POLICY IF EXISTS "analysis scoped read" ON public.image_analysis;
CREATE POLICY "analysis scoped read" ON public.image_analysis FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = image_analysis.session_id
  AND (private.is_officer(auth.uid()) OR s.institute_id = private.user_institute_id(auth.uid()) OR s.classroom_id = private.user_classroom_id(auth.uid()))));

DROP POLICY IF EXISTS "trainer adds analysis" ON public.image_analysis;
CREATE POLICY "trainer adds analysis" ON public.image_analysis FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = image_analysis.session_id AND s.classroom_id = private.user_classroom_id(auth.uid())));

DROP POLICY IF EXISTS "notifications scoped read" ON public.notifications;
CREATE POLICY "notifications scoped read" ON public.notifications FOR SELECT TO authenticated
USING (private.is_officer(auth.uid()) OR institute_id = private.user_institute_id(auth.uid()));

DROP POLICY IF EXISTS "notifications scoped update" ON public.notifications;
CREATE POLICY "notifications scoped update" ON public.notifications FOR UPDATE TO authenticated
USING (private.is_officer(auth.uid()) OR institute_id = private.user_institute_id(auth.uid()))
WITH CHECK (private.is_officer(auth.uid()) OR institute_id = private.user_institute_id(auth.uid()));

DROP POLICY IF EXISTS "reports scoped read" ON public.reports;
CREATE POLICY "reports scoped read" ON public.reports FOR SELECT TO authenticated
USING (deleted_at IS NULL AND (private.is_officer(auth.uid()) OR institute_id = private.user_institute_id(auth.uid()) OR classroom_id = private.user_classroom_id(auth.uid())));

DROP POLICY IF EXISTS "officers can soft delete reports" ON public.reports;
CREATE POLICY "officers can soft delete reports" ON public.reports FOR UPDATE TO authenticated
USING (private.is_officer(auth.uid())) WITH CHECK (private.is_officer(auth.uid()));

-- 3. profiles: own row + officers
DROP POLICY IF EXISTS "profiles readable by signed in users" ON public.profiles;
CREATE POLICY "profiles readable by self or officer" ON public.profiles FOR SELECT TO authenticated
USING (id = auth.uid() OR private.is_officer(auth.uid()));

-- 4. user_roles: own row + officers
DROP POLICY IF EXISTS "roles readable by signed in users" ON public.user_roles;
CREATE POLICY "roles readable by self or officer" ON public.user_roles FOR SELECT TO authenticated
USING (user_id = auth.uid() OR private.is_officer(auth.uid()));

-- 5. storage: scope classroom-images to the viewer's classroom/institute
DROP POLICY IF EXISTS "authenticated can read classroom images" ON storage.objects;
DROP POLICY IF EXISTS "authenticated can upload classroom images" ON storage.objects;
CREATE POLICY "classroom images scoped read" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'classroom-images'
  AND (
    private.is_officer(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.classrooms c
      WHERE c.id::text = (storage.foldername(name))[1]
        AND (c.institute_id = private.user_institute_id(auth.uid())
             OR c.id = private.user_classroom_id(auth.uid()))
    )
  )
);

-- 6. drop the publicly callable helper copies
DROP FUNCTION IF EXISTS public.has_role(uuid, public.app_role);
DROP FUNCTION IF EXISTS public.is_officer(uuid);
DROP FUNCTION IF EXISTS public.user_institute_id(uuid);
DROP FUNCTION IF EXISTS public.user_classroom_id(uuid);

-- 7. safety check: policies must still evaluate for the authenticated role
DO $$
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM 1 FROM public.reports LIMIT 1;
  PERFORM 1 FROM public.profiles LIMIT 1;
  PERFORM 1 FROM public.user_roles LIMIT 1;
  PERFORM 1 FROM public.sessions LIMIT 1;
  PERFORM 1 FROM storage.objects LIMIT 1;
  RESET ROLE;
END $$;