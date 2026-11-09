CREATE TABLE public.pre_exam_resets (
 student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 level text NOT NULL CHECK (level IN ('p6','m3')),
 subject text NOT NULL CHECK (subject IN ('math','thai','eng','sci')),
 kind text NOT NULL CHECK (kind IN ('pre1','pre2')),
 reset_at timestamptz NOT NULL DEFAULT now(),
 teacher_id uuid NOT NULL,
 PRIMARY KEY(student_id,level,subject,kind)
);
GRANT SELECT ON public.pre_exam_resets TO authenticated;
GRANT ALL ON public.pre_exam_resets TO service_role;
ALTER TABLE public.pre_exam_resets ENABLE ROW LEVEL SECURITY;
CREATE POLICY pre_resets_read ON public.pre_exam_resets FOR SELECT TO authenticated USING (student_id=auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=student_id AND p.school_code=public.teacher_school(auth.uid())));
CREATE FUNCTION public.teacher_reset_pre(_student_id uuid,_level text,_subject text,_kind text) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE school text; reset_time timestamptz := clock_timestamp();
BEGIN
 school := public.teacher_school(auth.uid());
 IF school IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id AND r.role='student' WHERE p.id=_student_id AND p.school_code=school) THEN RAISE EXCEPTION 'Student not in your school'; END IF;
 IF _level NOT IN ('p6','m3') OR _subject NOT IN ('math','thai','eng','sci') OR _kind NOT IN ('pre1','pre2') THEN RAISE EXCEPTION 'Invalid PRE exam'; END IF;
 INSERT INTO public.pre_exam_resets(student_id,level,subject,kind,reset_at,teacher_id) VALUES (_student_id,_level,_subject,_kind,reset_time,auth.uid()) ON CONFLICT(student_id,level,subject,kind) DO UPDATE SET reset_at=EXCLUDED.reset_at, teacher_id=EXCLUDED.teacher_id;
 DELETE FROM public.essay_answers e USING public.attempts a WHERE e.attempt_id=a.id AND a.user_id=_student_id AND a.level=_level AND a.subject=_subject AND a.kind=_kind AND a.at<=reset_time;
 DELETE FROM public.attempts WHERE user_id=_student_id AND level=_level AND subject=_subject AND kind=_kind AND at<=reset_time;
 RETURN reset_time;
END $$;
REVOKE ALL ON FUNCTION public.teacher_reset_pre(uuid,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.teacher_reset_pre(uuid,text,text,text) TO authenticated;
CREATE FUNCTION public.reject_reset_pre_attempt() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM public.pre_exam_resets r WHERE r.student_id=NEW.user_id AND r.level=NEW.level AND r.subject=NEW.subject AND r.kind=NEW.kind AND NEW.at<=r.reset_at) THEN RAISE EXCEPTION 'PRE attempt was reset by teacher'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER attempts_reset_guard BEFORE INSERT OR UPDATE ON public.attempts FOR EACH ROW EXECUTE FUNCTION public.reject_reset_pre_attempt();