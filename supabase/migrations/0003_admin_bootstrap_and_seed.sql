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
