-- =============================================================================
-- HuquqLab FULL SETUP SQL (0001 + 0002 + 0003)
-- Supabase SQL Editor ga to'liq nusxa olib RUN bosing!
-- Admin: akmaljaxonkulov00@gmail.com
-- =============================================================================

-- ==============================================================================
-- HuquqLab — 0001 Initial PostgreSQL Schema
-- Barcha jadvallarda UUID primary key, created_at/updated_at, FK, index va status
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------------------------
-- 1. FOYDALANUVCHI JADVALLARI
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT,
  target_university TEXT,
  target_exam_type TEXT DEFAULT 'milliy_sertifikat',
  bio TEXT DEFAULT '',
  avatar_url TEXT,
  xp_total INTEGER NOT NULL DEFAULT 0 CHECK (xp_total >= 0),
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  streak_days INTEGER NOT NULL DEFAULT 0 CHECK (streak_days >= 0),
  last_activity_date DATE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deleted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role)
);

CREATE TABLE IF NOT EXISTS public.user_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  daily_goal_minutes INTEGER NOT NULL DEFAULT 45 CHECK (daily_goal_minutes BETWEEN 10 AND 480),
  weekly_goal_tests INTEGER NOT NULL DEFAULT 5 CHECK (weekly_goal_tests BETWEEN 1 AND 50),
  leaderboard_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'system' CHECK (category IN ('system', 'study', 'legal', 'exam', 'achievement')),
  action_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

-- ------------------------------------------------------------------------------
-- 2. AI TEACHER JADVALLARI
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.uploaded_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_extension TEXT NOT NULL CHECK (file_extension IN ('pdf', 'docx', 'txt')),
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
  page_count INTEGER,
  storage_path TEXT NOT NULL,
  parse_error TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'ready', 'failed', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_uploaded_documents_user ON public.uploaded_documents(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.uploaded_documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL CHECK (chunk_index >= 0),
  content TEXT NOT NULL,
  page_number INTEGER,
  chapter_title TEXT,
  article_ref TEXT,
  token_count INTEGER NOT NULL DEFAULT 0,
  embedding JSONB,
  search_tsv TSVECTOR GENERATED ALWAYS AS (to_tsvector('simple', coalesce(chapter_title, '') || ' ' || coalesce(article_ref, '') || ' ' || content)) STORED,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (document_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_document_chunks_doc ON public.document_chunks(document_id, chunk_index);
CREATE INDEX IF NOT EXISTS idx_document_chunks_tsv ON public.document_chunks USING GIN (search_tsv);

CREATE TABLE IF NOT EXISTS public.document_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL UNIQUE REFERENCES public.uploaded_documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  detected_title TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  chapters JSONB NOT NULL DEFAULT '[]'::jsonb,
  articles JSONB NOT NULL DEFAULT '[]'::jsonb,
  key_terms JSONB NOT NULL DEFAULT '[]'::jsonb,
  important_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.uploaded_documents(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'lesson' CHECK (mode IN ('lesson', 'qa', 'test', 'exam')),
  title TEXT NOT NULL,
  current_topic TEXT,
  current_question_index INTEGER NOT NULL DEFAULT 0,
  awaiting_answer BOOLEAN NOT NULL DEFAULT FALSE,
  weak_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  session_summary TEXT,
  score_percent NUMERIC(5,2),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_sessions_user ON public.ai_sessions(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.ai_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  evaluation_verdict TEXT CHECK (evaluation_verdict IS NULL OR evaluation_verdict IN ('correct', 'partial', 'incorrect')),
  explanation TEXT,
  citations JSONB NOT NULL DEFAULT '[]'::jsonb,
  used_external_knowledge BOOLEAN NOT NULL DEFAULT FALSE,
  not_found_in_material BOOLEAN NOT NULL DEFAULT FALSE,
  token_usage INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_session ON public.ai_messages(session_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.generated_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.uploaded_documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id UUID REFERENCES public.ai_sessions(id) ON DELETE SET NULL,
  difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  prompt TEXT NOT NULL,
  expected_answer TEXT NOT NULL,
  explanation TEXT NOT NULL,
  source_chunk_id UUID REFERENCES public.document_chunks(id) ON DELETE SET NULL,
  source_page INTEGER,
  source_article TEXT,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'approved', 'rejected')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 3. TEST VA IMTIHON JADVALLARI
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.question_bank (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject TEXT NOT NULL DEFAULT 'Huquqshunoslik',
  section TEXT NOT NULL,
  topic TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  question_type TEXT NOT NULL DEFAULT 'single' CHECK (question_type IN ('single', 'multiple')),
  prompt TEXT NOT NULL,
  options JSONB NOT NULL,
  correct_option_ids JSONB NOT NULL,
  explanation TEXT NOT NULL,
  source_name TEXT NOT NULL,
  article_ref TEXT,
  source_verified_at DATE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  version INTEGER NOT NULL DEFAULT 1,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_question_bank_filter ON public.question_bank(status, subject, section, topic, difficulty);

CREATE TABLE IF NOT EXISTS public.tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT 'Huquqshunoslik',
  section TEXT,
  topic TEXT,
  difficulty TEXT CHECK (difficulty IN ('easy', 'medium', 'hard', 'mixed')),
  question_count INTEGER NOT NULL CHECK (question_count > 0),
  time_limit_minutes INTEGER CHECK (time_limit_minutes IS NULL OR time_limit_minutes > 0),
  shuffle_questions BOOLEAN NOT NULL DEFAULT TRUE,
  shuffle_options BOOLEAN NOT NULL DEFAULT TRUE,
  is_mistake_review BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.test_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id UUID NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.question_bank(id) ON DELETE RESTRICT,
  order_index INTEGER NOT NULL,
  question_snapshot JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (test_id, order_index)
);

CREATE TABLE IF NOT EXISTS public.test_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id UUID NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deadline_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ,
  total_questions INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  wrong_count INTEGER NOT NULL DEFAULT 0,
  unanswered_count INTEGER NOT NULL DEFAULT 0,
  score_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  topic_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_test_attempts_user ON public.test_attempts(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.test_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.test_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.question_bank(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  selected_option_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_correct BOOLEAN,
  idempotency_key TEXT,
  status TEXT NOT NULL DEFAULT 'saved' CHECK (status IN ('saved', 'final')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (attempt_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.exam_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  exam_type TEXT NOT NULL DEFAULT 'milliy_sertifikat_sample',
  description TEXT NOT NULL DEFAULT '',
  question_count INTEGER NOT NULL CHECK (question_count BETWEEN 1 AND 200),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 1 AND 360),
  passing_score_percent NUMERIC(5,2) NOT NULL DEFAULT 60.00,
  scoring_rules JSONB NOT NULL DEFAULT '{"correct_points": 1, "wrong_points": 0, "unanswered_points": 0}'::jsonb,
  question_selection_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  allowed_question_types JSONB NOT NULL DEFAULT '["single", "multiple"]'::jsonb,
  max_attempts_per_user INTEGER,
  hide_answers_until_submit BOOLEAN NOT NULL DEFAULT TRUE,
  is_official_verified BOOLEAN NOT NULL DEFAULT FALSE,
  official_source_url TEXT,
  verified_at DATE,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  config_id UUID NOT NULL REFERENCES public.exam_configs(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  config_snapshot JSONB NOT NULL,
  questions_snapshot JSONB NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deadline_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  submission_reason TEXT CHECK (submission_reason IS NULL OR submission_reason IN ('manual', 'auto_timeout')),
  total_questions INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  wrong_count INTEGER NOT NULL DEFAULT 0,
  unanswered_count INTEGER NOT NULL DEFAULT 0,
  raw_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  score_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  topic_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_immutable BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'auto_submitted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exam_sessions_user ON public.exam_sessions(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.exam_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  question_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  selected_option_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  is_correct BOOLEAN,
  last_idempotency_key TEXT,
  status TEXT NOT NULL DEFAULT 'saved' CHECK (status IN ('saved', 'final')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, question_id)
);

-- ------------------------------------------------------------------------------
-- 4. O'QUV REJASI VA TAKRORLASH JADVALLARI
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.learning_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  diagnostic_completed BOOLEAN NOT NULL DEFAULT FALSE,
  diagnostic_score NUMERIC(5,2),
  target_exam_date DATE,
  preferred_daily_minutes INTEGER NOT NULL DEFAULT 45,
  weak_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.learning_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  week_start DATE NOT NULL,
  week_end DATE NOT NULL,
  rationale TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.learning_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES public.learning_plans(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  task_type TEXT NOT NULL CHECK (task_type IN ('smart_test', 'revision', 'kazus', 'ai_teacher', 'legal_read')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  due_date DATE NOT NULL,
  estimated_minutes INTEGER NOT NULL DEFAULT 20,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'skipped')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.revision_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL DEFAULT 'manual' CHECK (source_type IN ('mistake', 'legal_term', 'article', 'date', 'manual')),
  source_question_id UUID REFERENCES public.question_bank(id) ON DELETE SET NULL,
  topic TEXT NOT NULL,
  front_text TEXT NOT NULL,
  back_text TEXT NOT NULL,
  article_ref TEXT,
  interval_days INTEGER NOT NULL DEFAULT 1,
  ease_factor NUMERIC(4,2) NOT NULL DEFAULT 2.50,
  repetition_count INTEGER NOT NULL DEFAULT 0,
  next_review_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_reviewed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'mastered', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_revision_cards_due ON public.revision_cards(user_id, status, next_review_at);

CREATE TABLE IF NOT EXISTS public.revision_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id UUID NOT NULL REFERENCES public.revision_cards(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating TEXT NOT NULL CHECK (rating IN ('know', 'partial', 'relearn')),
  previous_interval_days INTEGER NOT NULL,
  next_interval_days INTEGER NOT NULL,
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 5. HUQUQIY KONTENT JADVALLARI (LEGAL TRACKER & KAZUS LAB)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.legal_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  doc_number TEXT,
  category TEXT NOT NULL DEFAULT 'Qonun',
  source_name TEXT NOT NULL,
  official_url TEXT,
  adopted_date DATE,
  effective_date DATE,
  last_checked_at DATE,
  monitoring_mode TEXT NOT NULL DEFAULT 'manual_admin_import' CHECK (monitoring_mode IN ('manual_admin_import', 'official_api')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.legal_document_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_document_id UUID NOT NULL REFERENCES public.legal_documents(id) ON DELETE CASCADE,
  version_label TEXT NOT NULL,
  effective_date DATE,
  full_text TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.legal_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_document_id UUID NOT NULL REFERENCES public.legal_documents(id) ON DELETE CASCADE,
  version_id UUID REFERENCES public.legal_document_versions(id) ON DELETE CASCADE,
  article_number TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.legal_changes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_document_id UUID NOT NULL REFERENCES public.legal_documents(id) ON DELETE CASCADE,
  old_version_id UUID REFERENCES public.legal_document_versions(id) ON DELETE SET NULL,
  new_version_id UUID REFERENCES public.legal_document_versions(id) ON DELETE SET NULL,
  article_number TEXT NOT NULL,
  old_text TEXT NOT NULL DEFAULT '',
  new_text TEXT NOT NULL DEFAULT '',
  explanation TEXT NOT NULL,
  source_url TEXT,
  effective_date DATE,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.case_scenarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  topic TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'beginner' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  facts TEXT NOT NULL,
  question_prompt TEXT NOT NULL,
  rubric JSONB NOT NULL,
  verified_articles JSONB NOT NULL DEFAULT '[]'::jsonb,
  reference_solution TEXT NOT NULL DEFAULT '',
  source_name TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.case_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.case_scenarios(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_solution TEXT NOT NULL,
  ai_evaluation JSONB,
  total_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  max_score NUMERIC(5,2) NOT NULL DEFAULT 100,
  cited_articles JSONB NOT NULL DEFAULT '[]'::jsonb,
  uncertainty_disclosed BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'evaluated' CHECK (status IN ('pending', 'evaluated', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_case_attempts_user ON public.case_attempts(user_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 6. PROGRESS VA QABUL JADVALLARI (KNOWLEDGE MAP & ADMISSION NAVIGATOR)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.knowledge_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL DEFAULT 'Huquqshunoslik',
  topic TEXT NOT NULL,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  mastery_score NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (mastery_score BETWEEN 0 AND 100),
  confidence_level NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (confidence_level BETWEEN 0 AND 100),
  band TEXT NOT NULL DEFAULT 'weak' CHECK (band IN ('strong', 'average', 'weak')),
  last_practiced_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, subject, topic)
);

CREATE TABLE IF NOT EXISTS public.universities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  city TEXT NOT NULL,
  website_url TEXT,
  description TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.university_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id UUID NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  study_form TEXT NOT NULL DEFAULT 'kunduzgi' CHECK (study_form IN ('kunduzgi', 'sirtqi', 'kechki', 'masofaviy')),
  language TEXT NOT NULL DEFAULT 'O''zbek',
  required_subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admission_requirements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES public.university_programs(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL,
  certificate_benefit_note TEXT NOT NULL,
  application_deadline DATE,
  exam_window_note TEXT NOT NULL DEFAULT '',
  official_source_name TEXT NOT NULL,
  official_source_url TEXT,
  verified_at DATE,
  is_outdated BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 7. GAMIFICATION VA ADMIN AUDIT LOG JADVALLARI
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  xp_reward INTEGER NOT NULL DEFAULT 0 CHECK (xp_reward >= 0),
  criteria JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS public.xp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL CHECK (source_type IN ('smart_test', 'exam', 'ai_teacher', 'kazus', 'revision', 'achievement')),
  source_id UUID,
  idempotency_key TEXT UNIQUE,
  xp_amount INTEGER NOT NULL CHECK (xp_amount >= 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'voided')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xp_transactions_user ON public.xp_transactions(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.leaderboard_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  display_name TEXT NOT NULL,
  weekly_xp INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, week_start)
);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  changes JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  status TEXT NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON public.admin_audit_logs(created_at DESC);

-- ------------------------------------------------------------------------------
-- UPDATED_AT TRIGGERLARNI BARCHA JADVALLARGA QO'LLASH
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
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I', tbl, tbl);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', tbl, tbl);
  END LOOP;
END;
$$;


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


-- ==============================================================================
-- HuquqLab — 0003 Admin Bootstrap (akmaljaxonkulov00@gmail.com) & Starter Seed
-- ==============================================================================
-- 1. Yangi foydalanuvchi ro'yxatdan o'tganda admin email bo'lsa admin rolini berish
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
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = CASE WHEN public.profiles.full_name = '' THEN EXCLUDED.full_name ELSE public.profiles.full_name END;

  INSERT INTO public.user_roles (user_id, role, status)
  VALUES (NEW.id, 'student', 'active')
  ON CONFLICT (user_id, role) DO NOTHING;

  IF lower(COALESCE(NEW.email, '')) = 'akmaljaxonkulov00@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role, status)
    VALUES (NEW.id, 'admin', 'active')
    ON CONFLICT (user_id, role) DO UPDATE SET status = 'active';
  END IF;

  INSERT INTO public.user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.learning_profiles (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- 2. Mavjud auth.users foydalanuvchilarini backfill qilish
INSERT INTO public.profiles (id, email, full_name)
SELECT
  u.id,
  COALESCE(u.email, ''),
  COALESCE(u.raw_user_meta_data ->> 'full_name', split_part(COALESCE(u.email, ''), '@', 1))
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role, status)
SELECT u.id, 'student', 'active'
FROM auth.users u
ON CONFLICT (user_id, role) DO NOTHING;

INSERT INTO public.user_settings (user_id)
SELECT u.id
FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.learning_profiles (user_id)
SELECT u.id
FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

-- 3. akmaljaxonkulov00@gmail.com ni ADMIN qilish
INSERT INTO public.user_roles (user_id, role, status)
SELECT u.id, 'admin', 'active'
FROM auth.users u
WHERE lower(u.email) = 'akmaljaxonkulov00@gmail.com'
ON CONFLICT (user_id, role) DO UPDATE SET status = 'active';

-- 4. Boshlang'ich yutuqlar (achievements)
INSERT INTO public.achievements (code, title, description, xp_reward, criteria, status) VALUES
  ('first_test', 'Ilk qadam', 'Birinchi Smart Test urinishini muvaffaqiyatli yakunlash', 50, '{"type":"test_completed","count":1}'::jsonb, 'active'),
  ('five_tests', 'Barqaror mashqchi', '5 ta Smart Test urinishini yakunlash', 120, '{"type":"test_completed","count":5}'::jsonb, 'active'),
  ('exam_finisher', 'Imtihon chidamliligi', 'Birinchi Exam Simulator sessiyasini yakunlash', 120, '{"type":"exam_completed","count":1}'::jsonb, 'active'),
  ('kazus_analyst', 'Kazus tahlilchisi', 'Kamida 3 ta huquqiy kazusni baholashdan o''tkazish', 100, '{"type":"kazus_completed","count":3}'::jsonb, 'active'),
  ('revision_habit', 'Barqaror takrorlash', '10 ta kartochkani takrorlashdan o''tkazish', 80, '{"type":"revision_count","count":10}'::jsonb, 'active'),
  ('high_scorer', 'A''lo natija', 'Test yoki imtihonda 90% va undan yuqori natija qayd etish', 150, '{"type":"high_score","min_percent":90}'::jsonb, 'active')
ON CONFLICT (code) DO NOTHING;

-- 5. Namuna imtihon konfiguratsiyalari (Admin panel orqali tahrirlash/yangilash mumkin)
INSERT INTO public.exam_configs (
  id, title, exam_type, description, question_count, duration_minutes,
  passing_score_percent, is_official_verified, is_demo, status
) VALUES
(
  '11111111-1111-4111-8111-111111111111',
  'Namuna imtihon (45 savol / 90 daqiqa)',
  'milliy_sertifikat_sample',
  'Milliy sertifikat formatiga mos namuna konfiguratsiya. Rasmiy standart qiymatlari admin panel orqali yangilanadi.',
  45,
  90,
  60.00,
  FALSE,
  TRUE,
  'published'
),
(
  '11111111-1111-4111-8111-111111111112',
  'Tezkor sinov imtihoni (10 savol / 20 daqiqa)',
  'quick_sample',
  'O''z bilimingizni qisqa vaqt ichida sinab ko''rish uchun namuna sessiya.',
  10,
  20,
  60.00,
  FALSE,
  TRUE,
  'published'
)
ON CONFLICT (id) DO NOTHING;

-- 6. Namuna savollar banki (is_demo = true — Admin paneldan boshqariladi)
INSERT INTO public.question_bank (
  id, subject, section, topic, difficulty, question_type, prompt, options,
  correct_option_ids, explanation, source_name, article_ref, is_demo, status
) VALUES
(
  '22222222-2222-4222-8222-222222222201',
  'Huquqshunoslik',
  'Konstitutsiyaviy huquq',
  'O''zbekiston Respublikasi Konstitutsiyasi asoslari',
  'easy',
  'single',
  '[NAMUNA] Davlat hokimiyati tizimining bo''linishi prinsipiga ko''ra hokimiyat qaysi tarmoqlarga bo''linadi?',
  '[{"id":"a","text":"Qonun chiqaruvchi, ijro etuvchi va sud hokimiyati"},{"id":"b","text":"Faqat ijro etuvchi va mahalliy kengashlar"},{"id":"c","text":"Matbuot, ijro va moliya hokimiyati"},{"id":"d","text":"Prokuratura va parlament hokimiyati"}]'::jsonb,
  '["a"]'::jsonb,
  'Hokimiyatlar bo''linishi prinsipi qonun chiqaruvchi, ijro etuvchi va sud hokimiyati mustaqilligiga tayanadi.',
  'Namuna savollar to''plami (Demo)',
  'O''zR Konstitutsiyasi, 11-modda',
  TRUE,
  'published'
),
(
  '22222222-2222-4222-8222-222222222202',
  'Huquqshunoslik',
  'Fuqarolik huquqi',
  'Shartnoma va majburiyatlar',
  'medium',
  'single',
  '[NAMUNA] Fuqarolik-huquqiy bitim haqiqiy bo''lishi uchun qaysi shart majburiy hisoblanadi?',
  '[{"id":"a","text":"Tomonlarning erkin xohish-irodasi va qonunchilikka muvofiqligi"},{"id":"b","text":"Faqat og''zaki kelishuv"},{"id":"c","text":"Kamida uchta guvoh imzosi"},{"id":"d","text":"Sud qarori mavjudligi"}]'::jsonb,
  '["a"]'::jsonb,
  'Bitim qonunga muvofiq mazmunga, subyektlar muomala layoqatiga va erkin xohish-irodaga ega bo''lishi kerak.',
  'Namuna savollar to''plami (Demo)',
  'Namuna manba',
  TRUE,
  'published'
),
(
  '22222222-2222-4222-8222-222222222203',
  'Huquqshunoslik',
  'Mehnat huquqi',
  'Mehnat shartnomasi',
  'medium',
  'multiple',
  '[NAMUNA] Quyidagilardan qaysilari mehnat shartnomasining zaruriy shartlariga kiradi? (Bir nechta javobni tanlang)',
  '[{"id":"a","text":"Ish joyi va mehnat vazifasi"},{"id":"b","text":"Ish boshlash kuni"},{"id":"c","text":"Xodimning sevimli sport turi"},{"id":"d","text":"Mehnatga haq to''lash shartlari"}]'::jsonb,
  '["a","b","d"]'::jsonb,
  'Ish joyi, mehnat vazifasi, ish boshlash kuni va mehnatga haq to''lash shartlari mehnat shartnomasining muhim shartlaridir.',
  'Namuna savollar to''plami (Demo)',
  'Namuna manba',
  TRUE,
  'published'
),
(
  '22222222-2222-4222-8222-222222222204',
  'Huquqshunoslik',
  'Konstitutsiyaviy huquq',
  'Inson huquq va erkinliklari',
  'easy',
  'single',
  '[NAMUNA] O''zbekiston Respublikasida oliy qadriyat sifatida nima e''tirof etiladi?',
  '[{"id":"a","text":"Inson, uning hayoti, erkinligi, sha''ni, qadr-qimmati va boshqa daxlsiz huquqlari"},{"id":"b","text":"Faqat davlat mulki"},{"id":"c","text":"Faqat iqtisodiy ko''rsatkichlar"},{"id":"d","text":"Mahalliy o''zini o''zi boshqarish organlari"}]'::jsonb,
  '["a"]'::jsonb,
  'Konstitutsiyaning fundamental prinsipiga ko''ra inson va uning ajralmas huquqlari oliy qadriyatdir.',
  'Namuna savollar to''plami (Demo)',
  'O''zR Konstitutsiyasi, 13-modda',
  TRUE,
  'published'
),
(
  '22222222-2222-4222-8222-222222222205',
  'Huquqshunoslik',
  'Konstitutsiyaviy huquq',
  'Oliy Majlis va qonunchilik',
  'medium',
  'single',
  '[NAMUNA] O''zbekiston Respublikasi Oliy Majlisi nechta palatadan iborat?',
  '[{"id":"a","text":"Ikki palata: Qonunchilik palatasi va Senat"},{"id":"b","text":"Bir palatali parlament"},{"id":"c","text":"Uch palatali kengash"},{"id":"d","text":"To''rt palatali yig''in"}]'::jsonb,
  '["a"]'::jsonb,
  'Oliy Majlis quyi (Qonunchilik palatasi) va yuqori (Senat) palatalardan iborat.',
  'Namuna savollar to''plami (Demo)',
  'O''zR Konstitutsiyasi',
  TRUE,
  'published'
),
(
  '22222222-2222-4222-8222-222222222206',
  'Huquqshunoslik',
  'Fuqarolik huquqi',
  'Mulk huquqi',
  'easy',
  'single',
  '[NAMUNA] Mulk huquqining asosiy uchta tarkibiy vakolati qaysilar?',
  '[{"id":"a","text":"Egalik qilish, foydalanish va tasarruf etish"},{"id":"b","text":"Sotib olish, saqlash va berib yuborish"},{"id":"c","text":"Ijaraga olish, sug''urtalash va meros qoldirish"},{"id":"d","text":"Ro''yxatga olish, baholash va soliq to''lash"}]'::jsonb,
  '["a"]'::jsonb,
  'Mulkdor o''ziga tegishli mol-mulkka egalik qilish, undan foydalanish va uni tasarruf etish huquqiga ega.',
  'Namuna savollar to''plami (Demo)',
  'Namuna manba',
  TRUE,
  'published'
),
(
  '22222222-2222-4222-8222-222222222207',
  'Huquqshunoslik',
  'Fuqarolik huquqi',
  'Muomala layoqati',
  'hard',
  'single',
  '[NAMUNA] Umumiy qoidaga ko''ra fuqarolik muomala layoqati to''liq hajmda necha yoshdan vujudga keladi?',
  '[{"id":"a","text":"18 yoshga to''lish bilan"},{"id":"b","text":"14 yoshga to''lish bilan"},{"id":"c","text":"16 yoshga to''lish bilan"},{"id":"d","text":"21 yoshga to''lish bilan"}]'::jsonb,
  '["a"]'::jsonb,
  'Fuqaroning o''z harakatlari bilan fuqarolik huquqlariga ega bo''lish va majburiyatlar yaratish layoqati 18 yoshdan to''liq vujudga keladi.',
  'Namuna savollar to''plami (Demo)',
  'Namuna manba',
  TRUE,
  'published'
),
(
  '22222222-2222-4222-8222-222222222208',
  'Huquqshunoslik',
  'Oila huquqi',
  'Nikoh va oila asoslari',
  'easy',
  'single',
  '[NAMUNA] O''zbekiston Respublikasida nikoh yoshi umumiy qoidaga ko''ra erkaklar va ayollar uchun necha yosh etib belgilangan?',
  '[{"id":"a","text":"18 yosh"},{"id":"b","text":"17 yosh"},{"id":"c","text":"19 yosh"},{"id":"d","text":"20 yosh"}]'::jsonb,
  '["a"]'::jsonb,
  'Oila kodeksiga muvofiq nikoh yoshi erkaklar va ayollar uchun 18 yosh etib belgilangan.',
  'Namuna savollar to''plami (Demo)',
  'Oila kodeksi',
  TRUE,
  'published'
),
(
  '22222222-2222-4222-8222-222222222209',
  'Huquqshunoslik',
  'Jinoyat huquqi',
  'Jinoyat va jazo asoslari',
  'medium',
  'single',
  '[NAMUNA] Aybsizlik prezumpsiyasiga ko''ra, shaxs qachon jinoyat sodir etganlikda aybdor deb topilishi mumkin?',
  '[{"id":"a","text":"Faqat sudning qonuniy kuchga kirgan hukmi bilan"},{"id":"b","text":"Tergovchi gumon qilgan paytdan boshlab"},{"id":"c","text":"Prokuror qarori bilan"},{"id":"d","text":"Guvoh ko''rsatmasi berilishi bilan"}]'::jsonb,
  '["a"]'::jsonb,
  'Jinoyat sodir etishda ayblanayotgan shaxsning aybi qonunda nazarda tutilgan tartibda oshkora sud muhokamasi yo''li bilan isbotlanib, sud hukmi bilan aniqlanmaguncha aybsiz hisoblanadi.',
  'Namuna savollar to''plami (Demo)',
  'Namuna manba',
  TRUE,
  'published'
),
(
  '22222222-2222-4222-8222-222222222210',
  'Huquqshunoslik',
  'Ma''muriy huquq',
  'Ma''muriy javobgarlik',
  'medium',
  'single',
  '[NAMUNA] Umumiy qoidaga ko''ra ma''muriy javobgarlik necha yoshga to''lgan shaxslarga nisbatan qo''llaniladi?',
  '[{"id":"a","text":"16 yoshga to''lgan"},{"id":"b","text":"14 yoshga to''lgan"},{"id":"c","text":"18 yoshga to''lgan"},{"id":"d","text":"15 yoshga to''lgan"}]'::jsonb,
  '["a"]'::jsonb,
  'Ma''muriy javobgarlik to''g''risidagi kodeksga ko''ra umumiy ma''muriy javobgarlik yoshi 16 yoshdir.',
  'Namuna savollar to''plami (Demo)',
  'MJtK',
  TRUE,
  'published'
),
(
  '22222222-2222-4222-8222-222222222211',
  'Huquqshunoslik',
  'Mehnat huquqi',
  'Ish vaqti va dam olish',
  'easy',
  'single',
  '[NAMUNA] Xodim uchun normal ish vaqtining haftalik eng ko''p davomiyligi qancha bo''lishi mumkin?',
  '[{"id":"a","text":"Haftasiga 40 soatdan ortiq bo''lmasligi kerak"},{"id":"b","text":"Haftasiga 50 soat"},{"id":"c","text":"Haftasiga 48 soat"},{"id":"d","text":"Haftasiga 30 soat"}]'::jsonb,
  '["a"]'::jsonb,
  'Mehnat qonunchiligiga ko''ra normal ish vaqti davomiyligi haftasiga 40 soatdan oshmasligi belgilangan.',
  'Namuna savollar to''plami (Demo)',
  'Mehnat kodeksi',
  TRUE,
  'published'
),
(
  '22222222-2222-4222-8222-222222222212',
  'Huquqshunoslik',
  'Davlat va huquq nazariyasi',
  'Huquq normasi tuzilishi',
  'hard',
  'multiple',
  '[NAMUNA] Huquq normasining klassik tarkibiy qismlarini tanlang. (Bir nechta javob)',
  '[{"id":"a","text":"Gipoteza"},{"id":"b","text":"Dispozitsiya"},{"id":"c","text":"Sanksiya"},{"id":"d","text":"Deklaratsiya"}]'::jsonb,
  '["a","b","c"]'::jsonb,
  'Klassik huquq normasi uch elementdan tashkil topadi: gipoteza (shart), dispozitsiya (qoida) va sanksiya (javobgarlik chorasi).',
  'Namuna savollar to''plami (Demo)',
  'Davlat va huquq nazariyasi',
  TRUE,
  'published'
)
ON CONFLICT (id) DO NOTHING;

-- 7. Namuna kazuslar
INSERT INTO public.case_scenarios (
  id, title, topic, difficulty, facts, question_prompt, rubric, verified_articles, reference_solution, source_name, is_demo, status
) VALUES
(
  '33333333-3333-4333-8333-333333333301',
  '[NAMUNA] Yozma mehnat shartnomasisiz ishga jalb qilish holati',
  'Mehnat huquqi',
  'beginner',
  'Fuqaro A. korxonaga oshpaz vazifasiga ishga kiradi. Ish beruvchi unga "bir oy sinov tariqasida yozma shartnomasiz ishlab tur, keyin rasmiylashtiramiz" deydi. Fuqaro A. 20 kun ishlaganidan so''ng ish beruvchi unga maosh to''lamasdan ishdan bo''shatadi.',
  'Mazkur vaziyatda qanday huquqiy muammo mavjud va fuqaro A.ning huquqlari qanday himoya qilinadi?',
  '[{"criterion":"Huquqiy muammoni aniqlash","max_points":25},{"criterion":"Tegishli normani topish","max_points":25},{"criterion":"Normani vaziyatga qo''llash","max_points":25},{"criterion":"Asoslantirish va xulosa","max_points":25}]'::jsonb,
  '[]'::jsonb,
  'Mehnat munosabatlari rasmiylashtirilmagan bo''lsa-da, amalda ishga ruxsat etilgan paytdan mehnat shartnomasi tuzilgan hisoblanadi; xodim ish haqini talab qilish va mehnat inspeksiyasi yoki sudga murojaat qilish huquqiga ega.',
  'Namuna kazus (Demo)',
  TRUE,
  'published'
),
(
  '33333333-3333-4333-8333-333333333302',
  '[NAMUNA] Sifatsiz maishiy texnikani qaytarish nizosi',
  'Fuqarolik huquqi',
  'intermediate',
  'Fuqaro B. do''kondan kafolat muddati 12 oy bo''lgan muzlatkich sotib oldi. 20 kundan keyin muzlatkich sovutmay qoldi. Sotuvchi "mahsulot ochilgan, qaytarib olmaymiz" deb rad etdi.',
  'Iste''molchi sifatida fuqaro B. qanday talablarni qo''yishi mumkin va sotuvchining javobi qonuniymi?',
  '[{"criterion":"Huquqiy muammoni aniqlash","max_points":25},{"criterion":"Iste''molchi huquqlarini ko''rsatish","max_points":25},{"criterion":"Normani vaziyatga qo''llash","max_points":25},{"criterion":"Asoslantirish va xulosa","max_points":25}]'::jsonb,
  '[]'::jsonb,
  'Sotuvchining rad etishi asossiz: kafolat muddatida nuqson aniqlanganda iste''molchi almashtirish, bepul ta''mirlash, narxni kamaytirish yoki shartnomani bekor qilib pulni qaytarishni talab qilishi mumkin.',
  'Namuna kazus (Demo)',
  TRUE,
  'published'
)
ON CONFLICT (id) DO NOTHING;

-- 8. Namuna qonunchilik hujjati (Legal Tracker)
INSERT INTO public.legal_documents (
  id, title, doc_number, category, source_name, official_url, monitoring_mode, last_checked_at, is_demo, status
) VALUES (
  '44444444-4444-4444-8444-444444444401',
  '[NAMUNA] O''zbekiston Respublikasi Konstitutsiyasi (tahrir namunasi)',
  'Namuna-01',
  'Konstitutsiya',
  'Lex.uz (Admin paneldan rasmiy matn import qilinadi)',
  'https://lex.uz',
  'manual_admin_import',
  CURRENT_DATE,
  TRUE,
  'published'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.legal_document_versions (
  id, legal_document_id, version_label, full_text, summary, status
) VALUES (
  '44444444-4444-4444-8444-444444444411',
  '44444444-4444-4444-8444-444444444401',
  'Namuna-v1',
  '1-modda. O''zbekiston — boshqaruvning respublika shakliga ega bo''lgan suveren, demokratik, huquqiy, ijtimoiy va dunyoviy davlat.' || E'\n' || '11-modda. O''zbekiston Respublikasi davlat hokimiyatining tizimi — hokimiyatning qonun chiqaruvchi, ijro etuvchi va sud hokimiyatiga bo''linishi prinsipiga asoslanadi.',
  'Boshlang''ich namuna versiya. Admin paneldan yangi rasmiy versiyalar yuklanganda moddalar kesimida farq avtomatik aniqlanadi.',
  'published'
)
ON CONFLICT (id) DO NOTHING;

-- 9. Namuna OTM va qabul talablari (Admission Navigator)
INSERT INTO public.universities (
  id, name, short_name, city, website_url, description, is_demo, status
) VALUES
(
  '55555555-5555-4555-8555-555555555501',
  'Toshkent davlat yuridik universiteti',
  'TDYU',
  'Toshkent',
  'https://tsul.uz',
  'Huquqshunoslik sohasi bo''yicha O''zbekistondagi yetakchi oliy ta''lim muassasasi (namuna yozuv — rasmiy qabul talablari admin paneldan yangilanadi).',
  TRUE,
  'published'
),
(
  '55555555-5555-4555-8555-555555555502',
  'Jahon iqtisodiyoti va diplomatiya universiteti',
  'JIDU',
  'Toshkent',
  'https://uwed.uz',
  'Xalqaro huquq va diplomatiya yo''nalishlariga ixtisoslashgan universitet (namuna yozuv — rasmiy qabul talablari admin paneldan yangilanadi).',
  TRUE,
  'published'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.university_programs (
  id, university_id, name, study_form, language, required_subjects, status
) VALUES
(
  '55555555-5555-4555-8555-555555555511',
  '55555555-5555-4555-8555-555555555501',
  'Yurisprudensiya',
  'kunduzgi',
  'O''zbek',
  '["Huquqshunoslik", "Chet tili"]'::jsonb,
  'published'
),
(
  '55555555-5555-4555-8555-555555555512',
  '55555555-5555-4555-8555-555555555502',
  'Xalqaro huquq',
  'kunduzgi',
  'O''zbek',
  '["Huquqshunoslik", "Chet tili"]'::jsonb,
  'published'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.admission_requirements (
  id, program_id, academic_year, certificate_benefit_note, official_source_name, official_source_url, verified_at, is_outdated, is_demo, status
) VALUES
(
  '55555555-5555-4555-8555-555555555521',
  '55555555-5555-4555-8555-555555555511',
  '2026-2027',
  'Namuna izoh: Rasmiy milliy sertifikat imtiyoz shartlarini admin panel orqali BMBA/TDYU manbasi asosida tasdiqlab kiriting.',
  'Namuna (Admin tasdiqlashi kerak)',
  'https://tsul.uz',
  CURRENT_DATE,
  FALSE,
  TRUE,
  'published'
),
(
  '55555555-5555-4555-8555-555555555522',
  '55555555-5555-4555-8555-555555555512',
  '2026-2027',
  'Namuna izoh: Rasmiy qabul talablarini admin panel orqali yangilang.',
  'Namuna (Admin tasdiqlashi kerak)',
  'https://uwed.uz',
  CURRENT_DATE,
  FALSE,
  TRUE,
  'published'
)
ON CONFLICT (id) DO NOTHING;

-- PostgREST schema keshini yangilash
NOTIFY pgrst, 'reload schema';

