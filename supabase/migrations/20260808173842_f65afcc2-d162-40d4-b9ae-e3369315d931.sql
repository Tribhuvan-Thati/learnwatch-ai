DROP POLICY IF EXISTS "classroom images scoped read" ON storage.objects;

CREATE POLICY "classroom images scoped read"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'classroom-images'
  AND (
    private.is_officer(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.classrooms c
      WHERE c.id::text = (storage.foldername(storage.objects.name))[1]
        AND (
          c.institute_id = private.user_institute_id(auth.uid())
          OR c.id = private.user_classroom_id(auth.uid())
        )
    )
  )
);