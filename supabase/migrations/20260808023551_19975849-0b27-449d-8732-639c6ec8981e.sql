DROP POLICY IF EXISTS "reports scoped read" ON public.reports;
CREATE POLICY "reports scoped read" ON public.reports
FOR SELECT TO authenticated
USING (
  private.is_officer(auth.uid())
  OR (
    deleted_at IS NULL
    AND (
      institute_id = private.user_institute_id(auth.uid())
      OR classroom_id = private.user_classroom_id(auth.uid())
    )
  )
);