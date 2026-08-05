CREATE POLICY "authenticated can upload classroom images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'classroom-images');

CREATE POLICY "authenticated can read classroom images"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'classroom-images');