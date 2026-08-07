ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

DROP POLICY IF EXISTS "reports scoped read" ON public.reports;
CREATE POLICY "reports scoped read" ON public.reports
FOR SELECT TO authenticated
USING (
  deleted_at IS NULL AND (
    is_officer(auth.uid())
    OR institute_id = user_institute_id(auth.uid())
    OR classroom_id = user_classroom_id(auth.uid())
  )
);

CREATE POLICY "officers can soft delete reports" ON public.reports
FOR UPDATE TO authenticated
USING (is_officer(auth.uid()))
WITH CHECK (is_officer(auth.uid()));