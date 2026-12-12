-- ==============================================================================
-- HuquqLab — 0002 Row Level Security (RLS), Auth Triggers & Private Storage
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.is_admin(check_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = check_user_id
      AND role = 'admin'
      AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(COALESCE(NEW.email, ''), '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role, status)
  VALUES (NEW.id, 'student', 'active')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.learning_profiles (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------------------------
-- RLS NI BARCHA JADVALLARDA YOQISH
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'profiles', 'user_roles', 'user_settings', 'notifications',
    'uploaded_documents', 'document_chunks', 'document_analysis', 'ai_sessions', 'ai_messages', 'generated_questions',
    'question_bank', 'tests', 'test_questions', 'test_attempts', 'test_answers', 'exam_configs', 'exam_sessions', 'exam_answers',
    'learning_profiles', 'learning_plans', 'learning_tasks', 'revision_cards', 'revision_progress',
    'legal_documents', 'legal_document_versions', 'legal_articles', 'legal_changes', 'case_scenarios', 'case_attempts',
    'knowledge_progress', 'universities', 'university_programs', 'admission_requirements',
    'achievements', 'user_achievements', 'xp_transactions', 'leaderboard_entries', 'admin_audit_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
  END LOOP;
END;
$$;

-- Profiles: foydalanuvchi faqat o'zini ko'radi va tahrirlaydi; admin hammani ko'radi
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- User roles: faqat o'z rolini ko'radi, faqat admin o'zgartira oladi
DROP POLICY IF EXISTS "user_roles_select_own_or_admin" ON public.user_roles;
CREATE POLICY "user_roles_select_own_or_admin" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "user_roles_admin_manage" ON public.user_roles;
CREATE POLICY "user_roles_admin_manage" ON public.user_roles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- User-owned jadvallar uchun yagona shablon siyosatlar
DROP POLICY IF EXISTS "user_settings_own" ON public.user_settings;
CREATE POLICY "user_settings_own" ON public.user_settings
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "notifications_own" ON public.notifications;
CREATE POLICY "notifications_own" ON public.notifications
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "uploaded_documents_own" ON public.uploaded_documents;
CREATE POLICY "uploaded_documents_own" ON public.uploaded_documents
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "document_chunks_own" ON public.document_chunks;
CREATE POLICY "document_chunks_own" ON public.document_chunks
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "document_analysis_own" ON public.document_analysis;
CREATE POLICY "document_analysis_own" ON public.document_analysis
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "ai_sessions_own" ON public.ai_sessions;
CREATE POLICY "ai_sessions_own" ON public.ai_sessions
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "ai_messages_own" ON public.ai_messages;
CREATE POLICY "ai_messages_own" ON public.ai_messages
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "generated_questions_own" ON public.generated_questions;
CREATE POLICY "generated_questions_own" ON public.generated_questions
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- Test va Imtihon urinishlari (faqat o'ziniki)
DROP POLICY IF EXISTS "tests_own_or_published" ON public.tests;
CREATE POLICY "tests_own_or_published" ON public.tests
  FOR SELECT USING (auth.uid() = user_id OR user_id IS NULL OR public.is_admin());
DROP POLICY IF EXISTS "tests_insert_own" ON public.tests;
CREATE POLICY "tests_insert_own" ON public.tests
  FOR INSERT WITH CHECK (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "tests_update_own" ON public.tests;
CREATE POLICY "tests_update_own" ON public.tests
  FOR UPDATE USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "test_questions_read_via_test" ON public.test_questions;
CREATE POLICY "test_questions_read_via_test" ON public.test_questions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.tests t WHERE t.id = test_id AND (t.user_id = auth.uid() OR t.user_id IS NULL))
    OR public.is_admin()
  );
DROP POLICY IF EXISTS "test_questions_insert_own_test" ON public.test_questions;
CREATE POLICY "test_questions_insert_own_test" ON public.test_questions
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.tests t WHERE t.id = test_id AND t.user_id = auth.uid())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "test_attempts_own" ON public.test_attempts;
CREATE POLICY "test_attempts_own" ON public.test_attempts
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "test_answers_own" ON public.test_answers;
CREATE POLICY "test_answers_own" ON public.test_answers
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "exam_sessions_own" ON public.exam_sessions;
CREATE POLICY "exam_sessions_own" ON public.exam_sessions
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "exam_answers_own" ON public.exam_answers;
CREATE POLICY "exam_answers_own" ON public.exam_answers
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- O'quv rejasi va Takrorlash
DROP POLICY IF EXISTS "learning_profiles_own" ON public.learning_profiles;
CREATE POLICY "learning_profiles_own" ON public.learning_profiles
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "learning_plans_own" ON public.learning_plans;
CREATE POLICY "learning_plans_own" ON public.learning_plans
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "learning_tasks_own" ON public.learning_tasks;
CREATE POLICY "learning_tasks_own" ON public.learning_tasks
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "revision_cards_own" ON public.revision_cards;
CREATE POLICY "revision_cards_own" ON public.revision_cards
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "revision_progress_own" ON public.revision_progress;
CREATE POLICY "revision_progress_own" ON public.revision_progress
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- Kazus urinishlari va Bilim xaritasi
DROP POLICY IF EXISTS "case_attempts_own" ON public.case_attempts;
CREATE POLICY "case_attempts_own" ON public.case_attempts
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "knowledge_progress_own" ON public.knowledge_progress;
CREATE POLICY "knowledge_progress_own" ON public.knowledge_progress
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- Gamification
DROP POLICY IF EXISTS "user_achievements_own" ON public.user_achievements;
CREATE POLICY "user_achievements_own" ON public.user_achievements
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "user_achievements_admin_manage" ON public.user_achievements;
CREATE POLICY "user_achievements_admin_manage" ON public.user_achievements
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "xp_transactions_own_read" ON public.xp_transactions;
CREATE POLICY "xp_transactions_own_read" ON public.xp_transactions
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "xp_transactions_admin_or_service" ON public.xp_transactions;
CREATE POLICY "xp_transactions_admin_or_service" ON public.xp_transactions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "leaderboard_entries_select_visible" ON public.leaderboard_entries;
CREATE POLICY "leaderboard_entries_select_visible" ON public.leaderboard_entries
  FOR SELECT USING (is_visible = TRUE OR auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "leaderboard_entries_manage_own" ON public.leaderboard_entries;
CREATE POLICY "leaderboard_entries_manage_own" ON public.leaderboard_entries
  FOR ALL USING (auth.uid() = user_id OR public.is_admin()) WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- Ommaviy/nashr qilingan kontent (published -> authenticated o'qiydi, admin boshqaradi)
DROP POLICY IF EXISTS "question_bank_read_published" ON public.question_bank;
CREATE POLICY "question_bank_read_published" ON public.question_bank
  FOR SELECT USING ((status = 'published' AND auth.role() = 'authenticated') OR public.is_admin());
DROP POLICY IF EXISTS "question_bank_admin_manage" ON public.question_bank;
CREATE POLICY "question_bank_admin_manage" ON public.question_bank
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "exam_configs_read_published" ON public.exam_configs;
CREATE POLICY "exam_configs_read_published" ON public.exam_configs
  FOR SELECT USING ((status = 'published' AND auth.role() = 'authenticated') OR public.is_admin());
DROP POLICY IF EXISTS "exam_configs_admin_manage" ON public.exam_configs;
CREATE POLICY "exam_configs_admin_manage" ON public.exam_configs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "legal_documents_read_published" ON public.legal_documents;
CREATE POLICY "legal_documents_read_published" ON public.legal_documents
  FOR SELECT USING (status = 'published' OR public.is_admin());
DROP POLICY IF EXISTS "legal_documents_admin_manage" ON public.legal_documents;
CREATE POLICY "legal_documents_admin_manage" ON public.legal_documents
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "legal_document_versions_read_published" ON public.legal_document_versions;
CREATE POLICY "legal_document_versions_read_published" ON public.legal_document_versions
  FOR SELECT USING (status = 'published' OR public.is_admin());
DROP POLICY IF EXISTS "legal_document_versions_admin_manage" ON public.legal_document_versions;
CREATE POLICY "legal_document_versions_admin_manage" ON public.legal_document_versions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "legal_articles_read_published" ON public.legal_articles;
CREATE POLICY "legal_articles_read_published" ON public.legal_articles
  FOR SELECT USING (status = 'published' OR public.is_admin());
DROP POLICY IF EXISTS "legal_articles_admin_manage" ON public.legal_articles;
CREATE POLICY "legal_articles_admin_manage" ON public.legal_articles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "legal_changes_read_published" ON public.legal_changes;
CREATE POLICY "legal_changes_read_published" ON public.legal_changes
  FOR SELECT USING (status = 'published' OR public.is_admin());
DROP POLICY IF EXISTS "legal_changes_admin_manage" ON public.legal_changes;
CREATE POLICY "legal_changes_admin_manage" ON public.legal_changes
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "case_scenarios_read_published" ON public.case_scenarios;
CREATE POLICY "case_scenarios_read_published" ON public.case_scenarios
  FOR SELECT USING ((status = 'published' AND auth.role() = 'authenticated') OR public.is_admin());
DROP POLICY IF EXISTS "case_scenarios_admin_manage" ON public.case_scenarios;
CREATE POLICY "case_scenarios_admin_manage" ON public.case_scenarios
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "universities_read_published" ON public.universities;
CREATE POLICY "universities_read_published" ON public.universities
  FOR SELECT USING (status = 'published' OR public.is_admin());
DROP POLICY IF EXISTS "universities_admin_manage" ON public.universities;
CREATE POLICY "universities_admin_manage" ON public.universities
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "university_programs_read_published" ON public.university_programs;
CREATE POLICY "university_programs_read_published" ON public.university_programs
  FOR SELECT USING (status = 'published' OR public.is_admin());
DROP POLICY IF EXISTS "university_programs_admin_manage" ON public.university_programs;
CREATE POLICY "university_programs_admin_manage" ON public.university_programs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admission_requirements_read_published" ON public.admission_requirements;
CREATE POLICY "admission_requirements_read_published" ON public.admission_requirements
  FOR SELECT USING (status = 'published' OR public.is_admin());
DROP POLICY IF EXISTS "admission_requirements_admin_manage" ON public.admission_requirements;
CREATE POLICY "admission_requirements_admin_manage" ON public.admission_requirements
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "achievements_read_active" ON public.achievements;
CREATE POLICY "achievements_read_active" ON public.achievements
  FOR SELECT USING (status = 'active' OR public.is_admin());
DROP POLICY IF EXISTS "achievements_admin_manage" ON public.achievements;
CREATE POLICY "achievements_admin_manage" ON public.achievements
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_audit_logs_admin_only" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_admin_only" ON public.admin_audit_logs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- PRIVATE STORAGE BUCKET (student-materials) VA RLS
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'student-materials',
  'student-materials',
  FALSE,
  10485760,
  ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain'
  ]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "student_materials_select_own" ON storage.objects;
CREATE POLICY "student_materials_select_own" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'student-materials'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
  );

DROP POLICY IF EXISTS "student_materials_insert_own" ON storage.objects;
CREATE POLICY "student_materials_insert_own" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'student-materials'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "student_materials_delete_own" ON storage.objects;
CREATE POLICY "student_materials_delete_own" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'student-materials'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
  );
