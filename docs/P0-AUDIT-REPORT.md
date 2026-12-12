# P0 — Repository Audit Hisoboti

**Sana:** 2026-12-07  
**Ishchi papka:** `c:\Users\ANUBIS PC\Desktop\huquq`  
**Maqom:** Yangi (greenfield) loyiha — boshlang‘ich kod bazasi mavjud emas.

---

## 1. Repository va muhit auditi

| Tekshiruv bandi | Aniqlangan holat | Izoh |
|---|---|---|
| Fayllar va papkalar | Bo‘sh papka | Hech qanday manba kodi, konfiguratsiya yoki `Juristiv`ga oid fayllar topilmadi. |
| Git holati | `.git` mavjud emas | Git repository va remote ulanmagan. |
| Node.js / npm | Node `v25.9.0`, npm `11.12.1` | O‘rnatilgan va ishga tayyor. |
| Python | Python `3.12.10` | O‘rnatilgan. |
| pnpm / Supabase CLI / Docker / psql | O‘rnatilmagan | Lokal DB konteyneri yo‘q; Supabase loyihasi va env kalitlari tashqi sozlashni talab qiladi. |

## 2. Mavjud stack, sahifalar, DB, Auth va xavfsizlik holati

- **Mavjud stack:** Yo‘q (greenfield). Master Promptdagi tavsiya etilgan stack tanlanadi: **Next.js App Router + React + TypeScript + Tailwind CSS + shadcn/ui uslubidagi original dizayn tizimi + Zod + Supabase (PostgreSQL, Auth, Private Storage) + Provider-independent AI Adapter + Vitest & Playwright**.
- **Mavjud sahifalar / API / DB / Auth:** Yo‘q. Noldan xavfsiz arxitektura asosida quriladi.
- **Konseptual tekshiruv:** Repo ichida `Juristiv` yoki boshqa mahsulot izlari yo‘q; loyiha 100% O‘zbekistonlik abituriyentlar uchun huquqiy ta’lim (Milliy sertifikat, TDYU, JIDU va boshqa OTMlarga tayyorgarlik) platformasi sifatida yaratiladi.

## 3. Ustuvor vazifalar va xatarlar (Risk Register)

1. **Tashqi credentials (Bloklovchi tashqi bog‘liqlik):** Supabase (`URL`, `ANON_KEY`, `SERVICE_ROLE_KEY`), AI provayder API kalitlari (`OPENAI_API_KEY` / `GEMINI_API_KEY` / `ANTHROPIC_API_KEY`) va ixtiyoriy Google OAuth kalitlari muhitda berilmagan.
   - *Yechim:* Barcha integratsiyalar haqiqiy server-side adapterlar va SQL migratsiyalar + RLS siyosatlari bilan to‘liq yoziladi; kalitlar kiritilmagan holatda soxta ma’lumot/soxta AI javobi o‘rniga aniq "sozlanmagan (unconfigured)" xabari va `.env.example` + setup yo‘riqnomasi beriladi.
2. **Rasmiy imtihon va qabul ma’lumotlari:** Kod ichida tasdiqlanmagan milliy sertifikat ball chegarasi yoki OTM imtiyozlari "rasmiy standart" sifatida qotirib qo‘yilmasligi shart.
   - *Yechim:* Admin panel orqali sozlanadigan `exam_configs`, `legal_documents` va `admission_requirements` jadvallari hamda aniq "Namuna / Demo" belgisi ishlatiladi.
3. **Imtihon xavfsizligi va server-side ishonchlilik:** Taymer faqat server `deadline_at` ga tayanishi, javoblar idempotent saqlanishi, urinish boshlanganda konfiguratsiya snapshot qilinishi va topshirilgandan keyin immutable bo‘lishi kerak.
4. **AI / RAG va Prompt Injection himoyasi:** Yuklangan hujjatlardagi matn faqat tahlil qilinadigan ma’lumot sifatida ajratiladi, manba (sahifa/modda) ko‘rsatiladi va hujjatda yo‘q javob to‘qilmaydi.

## 4. Keyingi bosqich (P1 — Foundation)

Keyingi qadamda Next.js App Router loyihasi, dizayn tokenlari (`#102A43` chuqur navy, `#D6A84F` oltin aksent, light/dark rejim), responsive layout, Supabase Auth + RBAC (`student`, `admin`), to‘liq PostgreSQL schema va RLS migratsiyalari, AI provider adapter va Zod validatsiya qatlami yaratiladi.
