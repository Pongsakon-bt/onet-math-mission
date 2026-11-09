CREATE TABLE public.essay_ai_service_state (id text PRIMARY KEY, message text NOT NULL, status integer NOT NULL);
GRANT ALL ON public.essay_ai_service_state TO service_role;
ALTER TABLE public.essay_ai_service_state ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.essay_ai_service_state IS 'Persistent AI grading pause after account or provider denials. Service-role only; resume after owner repairs access.';