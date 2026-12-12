# HuquqLab — Production Deployment, Backup & Rollback Checklist

## 1. Environment va Secretlar
- [ ] `NEXT_PUBLIC_APP_URL` haqiqiy HTTPS domenga sozlangan.
- [ ] `NEXT_PUBLIC_SUPABASE_URL` va `NEXT_PUBLIC_SUPABASE_ANON_KEY` kiritilgan.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` faqat server muhitida (`NEXT_PUBLIC_` siz) saqlangan.
- [ ] `AI_PROVIDER` va tanlangan AI API kaliti server muhitida kiritilgan.
- [ ] `NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED` faqat Google Cloud + Supabase OAuth credentials haqiqiy sozlanganda `true` qilingan.

## 2. OAuth Callback va Auth
- [ ] Supabase Auth -> Redirect URLs: `https://<domain>/api/auth/callback` va `https://<domain>/auth/reset-password` qo‘shilgan.
- [ ] Email tasdiqlash shablonlari ishlayotgani tekshirilgan.

## 3. Database, RLS va Storage Policy
- [ ] `0001_initial_schema.sql` va `0002_rls_and_storage.sql` muvaffaqiyatli qo‘llanilgan.
- [ ] Barcha 34 jadvalda RLS yoqilgan (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`).
- [ ] `student-materials` private bucket mavjud va `public = false` holatda.
- [ ] Student A Student B ning fayllari, urinishlari yoki `document_chunks` yozuvlariga kira olmasligi tekshirilgan.

## 4. Monitoring, Rate Limits va Logs
- [ ] `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX_REQUESTS`, `AI_DAILY_USER_TOKEN_QUOTA` qiymatlari yuklamaga moslangan.
- [ ] Loglarda maxfiy kalitlar, parollar yoki shaxsiy hujjat matnlari yozilmayotgani tekshirilgan.
- [ ] `admin_audit_logs` jadvali admin o‘zgarishlarini yozayotgani tasdiqlangan.

## 5. Backup, Migration va Rollback Strategiyasi
- **Kunlik zaxira nusxa (Backup):** Supabase Point-in-Time Recovery (PITR) yoki kunlik `pg_dump` zaxiralash yoqiladi.
- **Migratsiya qoidasi:** Har bir yangi schema o‘zgarishi yangi raqamli fayl (`0003_*.sql`) sifatida faqat orqaga mos (additive) tarzda qo‘shiladi; mavjud `test_attempts` va `exam_sessions` snapshot ustunlariga buzuvchi o‘zgartirish kiritilmaydi.
- **Rollback:**
  1. Ilova kodi uchun Vercel’da oldingi barqaror deploymentga bir klik bilan rollback qilinadi.
  2. Schema migratsiyasi muammo tug‘dirsa, yangi qo‘shilgan ustun/jadval bo‘yicha alohida `down` SQL skripti yoki Supabase PITR nuqtasiga tiklash amalga oshiriladi.
