# HuquqLab — Huquqiy Ta’lim Uchun AI-Powered EdTech Platformasi

O‘zbekistondagi huquq fanidan milliy sertifikat imtihoni hamda TDYU, JIDU va boshqa oliy ta’lim muassasalariga kirishga tayyorlanayotgan abituriyentlar uchun o‘zbek tilida ishlaydigan, AI yordamida shaxsiylashtirilgan ta’lim platformasi.

---

## 1. Loyiha arxitekturasi

- **Frontend / App Router:** Next.js 15 (React 19, TypeScript, Tailwind CSS v4)
- **Original Design System:** Chuqur navy (`#102A43`), oq/och kulrang fon, ko‘k aksent, oltin urg‘u (`#D6A84F`), to‘liq Light/Dark rejim.
- **Backend & Validation:** Next.js API Route Handlers + Zod schema validation + Sliding-window rate limiting + Structured JSON error/success responses (`src/app/api/**`).
- **Domain Services Layer (`src/services/`):**
  - `scoring.service.ts` — Smart Test va Exam Simulator server-side baholash, snapshot va deadline nazorati
  - `exam-finalize.service.ts` — Imtihonni immutable yakunlash va auto-submit
  - `document.service.ts` — PDF/DOCX/TXT validatsiya, matn ajratish, prompt-injection himoyasi, chunking va RAG retrieval
  - `ai-teacher.service.ts` — Yuklangan materialga sodiq Q&A va semantik baholash
  - `kazus.service.ts` — Rubrikaga asoslangan va tekshirilgan moddalarga tayangan kazus tahlili
  - `learning.service.ts` — Mastery score, ishonchlilik, adaptive haftalik reja va spaced repetition (`1/3/7/14/30`)
  - `legal.service.ts` — Qonunchilik versiyalarini modda va satr kesimida solishtirish
  - `gamification.service.ts` & `xp-ledger.service.ts` — Anti-farming XP hisobi, darajalar va neytral streak UX
  - `audit.service.ts` — Admin amallari audit logi
- **Database, Auth & Storage:** Supabase PostgreSQL + Row Level Security (RLS) + Supabase Auth + Private Storage bucket (`student-materials`).
- **AI Adapter (`src/lib/ai/adapter.ts`):** Provayderdan mustaqil interfeys (`openai`, `gemini`, `anthropic`), timeout, retry va Zod JSON chiqish validatsiyasi.

---

## 2. Lokal ishga tushirish (Local Setup)

### 2.1. Talablar
- Node.js 20+ (sinovdan o‘tgan: `v25.9.0`)
- npm 10+
- Supabase loyihasi (PostgreSQL + Auth + Storage)
- Tanlangan AI provayder API kaliti (`OPENAI_API_KEY`, `GEMINI_API_KEY` yoki `ANTHROPIC_API_KEY`)

### 2.2. O‘rnatish va muhit o‘zgaruvchilari
```bash
npm install
cp .env.example .env.local
```
`.env.local` faylida quyidagi majburiy maydonlarni to‘ldiring:
- `NEXT_PUBLIC_APP_URL` (`http://localhost:3000`)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (faqat serverda!)
- `AI_MINOR_COMPLIANCE_MODE` (`strict` — voyaga yetmaganlar uchun 18+ cheklovli provayderlarni bloklaydi)
- `AI_PROVIDER` (`openai` | `anthropic` | `none`) va mos API kaliti (`OPENAI_API_KEY` yoki `ANTHROPIC_API_KEY`)
  > Eslatma: Standart self-serve `gemini` (Google AI Studio) va `groq` (GroqCloud) xizmat shartlari 18 yoshdan kichik foydalanuvchilar kiradigan ilovalarga ruxsat bermagani sababli `strict` rejimda avtomatik bloklanadi.

### 2.3. Ma’lumotlar bazasi migratsiyalari va Demo Seed
Supabase SQL Editor yoki Supabase CLI orqali quyidagi fayllarni ketma-ket bajaring:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_rls_and_storage.sql`
3. *(Ixtiyoriy demo ma’lumotlar uchun)* `supabase/seed.sql` — Diqqat: `seed.sql` ichidagi yozuvlar `is_demo = true` sifatida belgilangan va rasmiy qonun yoki rasmiy milliy sertifikat standarti emas!

### 2.4. Birinchi Admin foydalanuvchini yaratish
1. Ilovada `/auth/register` orqali ro‘yxatdan o‘ting va emailni tasdiqlang.
2. Supabase SQL Editor’da quyidagi so‘rovni bajaring:
```sql
INSERT INTO public.user_roles (user_id, role, status)
SELECT id, 'admin', 'active'
FROM auth.users
WHERE email = 'admin@yourdomain.uz'
ON CONFLICT (user_id, role) DO UPDATE SET status = 'active';
```

---

## 3. Skriptlar (Test, Lint, Typecheck, Build)

```bash
npm run dev        # Lokal ishlab chiqish serveri
npm run typecheck  # TypeScript tekshiruvi (tsc --noEmit)
npm run lint       # ESLint tekshiruvi
npm run test       # Vitest unit va integration testlar
npm run build      # Production build (next build)
npm run test:e2e   # Playwright E2E testlar (avval npm run build qiling)
```

---

## 4. Deploy qilish (Vercel)
1. Loyihani GitHub/GitLabga joylang va Vercel’da import qiling.
2. Vercel Environment Variables bo‘limiga `.env.example` dagi barcha server va public o‘zgaruvchilarni kiriting (`SUPABASE_SERVICE_ROLE_KEY` va AI API kalitlari aslo `NEXT_PUBLIC_` prefiksi bilan berilmasin!).
3. Supabase Auth > URL Configuration bo‘limida `Site URL` va `Redirect URLs` ga production domeningizni (`/api/auth/callback`) qo‘shing.
4. Batafsil tekshiruv ro‘yxati uchun [docs/DEPLOYMENT-CHECKLIST.md](docs/DEPLOYMENT-CHECKLIST.md) fayliga qarang.

---

## 5. Muammolarni bartaraf etish (Troubleshooting)
- **"Supabase Auth hali sozlanmagan":** `.env.local` faylida `NEXT_PUBLIC_SUPABASE_URL` va `NEXT_PUBLIC_SUPABASE_ANON_KEY` bo‘sh emasligini tekshiring va serverni qayta ishga tushiring.
- **"AI provayderi sozlanmagan":** `AI_PROVIDER` (`openai` yoki `anthropic`) va unga mos API kaliti to‘g‘ri kiritilganligini tekshiring.
- **Windows lokal muhitida TLS `UNABLE_TO_VERIFY_LEAF_SIGNATURE` xatosi:** Korporativ/lokal proksi sertifikati bo‘lsa, lokal serverni `NODE_OPTIONS=--use-system-ca npm run dev` bilan ishga tushiring.
- **PDF yuklaganda matn topilmadi:** Faqat rasm (skaner) ko‘rinishidagi PDF fayllarda matn qatlami bo‘lmaydi; matnli PDF, DOCX yoki TXT fayl yuklang.
