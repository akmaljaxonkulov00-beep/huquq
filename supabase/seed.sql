-- ==============================================================================
-- HuquqLab — Demo / Namuna Seed Ma'lumotlari
-- DIQQAT: Bu yozuvlar faqat tizimni sinash uchun NAMUNA (is_demo = true) hisoblanadi.
-- Rasmiy qonun hujjati, tasdiqlangan milliy sertifikat standarti yoki OTM qabul
-- talabi sifatida talqin qilinmasligi kerak; admin panel orqali yangilanadi.
-- ==============================================================================

INSERT INTO public.exam_configs (
  id, title, exam_type, description, question_count, duration_minutes,
  passing_score_percent, is_official_verified, is_demo, status
) VALUES (
  '11111111-1111-4111-8111-111111111111',
  'Namuna imtihon konfiguratsiyasi (45 savol / 90 daqiqa)',
  'milliy_sertifikat_sample',
  'Vaqtinchalik namuna konfiguratsiya. Rasmiy standart qiymatlari admin panel orqali tasdiqlangan manba asosida kiritilishi lozim.',
  45,
  90,
  60.00,
  FALSE,
  TRUE,
  'published'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.achievements (code, title, description, xp_reward, criteria) VALUES
  ('first_test', 'Ilk qadam', 'Birinchi Smart Test urinishini muvaffaqiyatli yakunlash', 50, '{"type":"test_completed","count":1}'::jsonb),
  ('exam_finisher', 'Imtihon chidamliligi', 'Birinchi Exam Simulator sessiyasini yakunlash', 120, '{"type":"exam_completed","count":1}'::jsonb),
  ('kazus_analyst', 'Kazus tahlilchisi', 'Kamida 3 ta huquqiy kazusni baholashdan o''tkazish', 100, '{"type":"kazus_completed","count":3}'::jsonb),
  ('revision_habit', 'Barqaror takrorlash', '10 ta kartochkani takrorlashdan o''tkazish', 80, '{"type":"revision_count","count":10}'::jsonb)
ON CONFLICT (code) DO NOTHING;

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
  '[NAMUNA SAVOL] Davlat hokimiyati tizimining bo''linishi prinsipiga ko''ra hokimiyat qaysi tarmoqlarga bo''linadi?',
  '[{"id":"a","text":"Qonun chiqaruvchi, ijro etuvchi va sud hokimiyati"},{"id":"b","text":"Faqat ijro etuvchi va mahalliy kengashlar"},{"id":"c","text":"Matbuot, ijro va moliya hokimiyati"},{"id":"d","text":"Prokuratura va parlament hokimiyati"}]'::jsonb,
  '["a"]'::jsonb,
  'Hokimiyatlar bo''linishi prinsipi qonun chiqaruvchi, ijro etuvchi va sud hokimiyati mustaqilligiga tayanadi (Admin tomonidan rasmiy modda bilan tasdiqlanadi).',
  'Namuna savollar to''plami (Demo)',
  'Namuna manba',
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
  '[NAMUNA SAVOL] Fuqarolik-huquqiy bitim haqiqiy bo''lishi uchun qaysi shart majburiy hisoblanadi?',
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
  '[NAMUNA SAVOL] Quyidagilardan qaysilari mehnat shartnomasining zaruriy shartlariga kiradi? (Bir nechta javobni tanlang)',
  '[{"id":"a","text":"Ish joyi va mehnat vazifasi"},{"id":"b","text":"Ish boshlash kuni"},{"id":"c","text":"Xodimning sevimli sport turi"},{"id":"d","text":"Mehnatga haq to''lash shartlari"}]'::jsonb,
  '["a","b","d"]'::jsonb,
  'Ish joyi, mehnat vazifasi, ish boshlash kuni va mehnatga haq to''lash shartlari mehnat shartnomasining muhim shartlaridir.',
  'Namuna savollar to''plami (Demo)',
  'Namuna manba',
  TRUE,
  'published'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.case_scenarios (
  id, title, topic, difficulty, facts, question_prompt, rubric, verified_articles, reference_solution, source_name, is_demo, status
) VALUES (
  '33333333-3333-4333-8333-333333333301',
  '[NAMUNA KAZUS] Yozma mehnat shartnomasisiz ishga jalb qilish holati',
  'Mehnat huquqi',
  'beginner',
  'Fuqaro A. korxonaga oshpaz vazifasiga ishga kiradi. Ish beruvchi unga "bir oy sinov tariqasida yozma shartnomasiz ishlab tur, keyin rasmiylashtiramiz" deydi. Fuqaro A. 20 kun ishlaganidan so''ng ish beruvchi unga maosh to''lamasdan ishdan bo''shatadi.',
  'Mazkur vaziyatda qanday huquqiy muammo mavjud va fuqaro A.ning huquqlari qanday himoya qilinadi?',
  '[{"criterion":"Huquqiy muammoni aniqlash","max_points":25},{"criterion":"Tegishli normani topish","max_points":25},{"criterion":"Normani vaziyatga qo''llash","max_points":25},{"criterion":"Asoslantirish va xulosa","max_points":25}]'::jsonb,
  '[]'::jsonb,
  'Bu namuna kazus bo''lib, amaldagi Mehnat kodeksi moddalari admin tomonidan legal_articles jadvalidan bog''lanadi.',
  'Namuna kazus (Demo)',
  TRUE,
  'published'
)
ON CONFLICT (id) DO NOTHING;
