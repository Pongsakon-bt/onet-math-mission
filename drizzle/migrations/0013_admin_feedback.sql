CREATE TABLE public.admin_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  category text NOT NULL DEFAULT 'suggestion',
  message text NOT NULL,
  image_paths text[] NOT NULL DEFAULT '{}',
  page_url text,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_feedback_user_idx ON public.admin_feedback (user_id, created_at DESC);
CREATE INDEX admin_feedback_created_idx ON public.admin_feedback (created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.admin_feedback TO authenticated;
GRANT ALL ON public.admin_feedback TO service_role;
ALTER TABLE public.admin_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY feedback_insert ON public.admin_feedback FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND status = 'open' AND char_length(message) BETWEEN 1 AND 4000 AND cardinality(image_paths) <= 3);
CREATE POLICY feedback_read ON public.admin_feedback FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY feedback_update ON public.admin_feedback FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

CREATE POLICY feedback_images_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'feedback-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY feedback_images_read ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'feedback-images' AND ((storage.foldername(name))[1] = (select auth.uid())::text OR (select public.has_role((select auth.uid()), 'admin'))));