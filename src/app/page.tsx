import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Brain,
  CheckCircle2,
  Compass,
  FileText,
  GraduationCap,
  ListChecks,
  Lock,
  Map,
  Scale,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { Button, Card, StatusBadge } from "@/components/ui/primitives";

const modulesOverview = [
  {
    icon: Brain,
    title: "AI Teacher (RAG)",
    desc: "Yuklagan PDF, DOCX yoki TXT konspektingizdan dars, savol-javob va manbali izohlar.",
  },
  {
    icon: ListChecks,
    title: "Smart Test",
    desc: "Mavzu, qiyinlik va xatolar banki kesimida tuziladigan aqlli testlar.",
  },
  {
    icon: Timer,
    title: "Exam Simulator",
    desc: "Server taymeri, navigator, flag va avtomatik tiklanishga ega imtihon muhiti.",
  },
  {
    icon: Compass,
    title: "Adaptive Learning",
    desc: "Haqiqiy urinishlaringizga asoslangan kunlik va haftalik shaxsiy tayyorgarlik rejasi.",
  },
  {
    icon: BookOpen,
    title: "Smart Revision",
    desc: "Xato savollar va moddalar uchun 1/3/7/14/30 kunlik intervalli takrorlash.",
  },
  {
    icon: FileText,
    title: "Legal Tracker",
    desc: "Qonunchilik hujjatlarining versiyalarini solishtirish va o‘zgarishlarni kuzatish.",
  },
  {
    icon: Scale,
    title: "Kazus Lab",
    desc: "Amaliy huquqiy vaziyatlarni yechish va 4 mezonli rubrika bo‘yicha tahlil olish.",
  },
  {
    icon: Map,
    title: "Knowledge Map",
    desc: "Kuchli, o‘rtacha va zaif mavzularingizni aniq foizlarda ko‘rsatuvchi xarita.",
  },
  {
    icon: GraduationCap,
    title: "Admission Navigator",
    desc: "OTM, yo‘nalishlar, qabul fanlari va sertifikat imtiyozlari bo‘yicha ma’lumotnoma.",
  },
  {
    icon: Award,
    title: "Gamification",
    desc: "Real bajarilgan mashg‘ulotlardan hisoblanadigan XP, darajalar va yutuqlar.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-page)]">
      <PublicHeader />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-24">
            <div className="lg:col-span-7">
              <StatusBadge
                tone="gold"
                label="O‘zbek tilidagi huquqiy ta’lim platformasi"
              />
              <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-5xl">
                Huquq fanidan tayyorgarlikni tizimli, aqlli va o‘lchanadigan
                jarayonga aylantiring
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
                Milliy sertifikat hamda TDYU, JIDU va boshqa oliy ta’lim
                muassasalariga kirishga tayyorlanayotgan abituriyentlar uchun
                yagona muhit: yuklangan darslik asosida AI o‘qituvchi, server-side
                imtihon simulyatori, kazuslar laboratoriyasi va manbaga tayangan
                tahlillar.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/auth/register">
                  <Button variant="primary" size="lg">
                    <span>Bepul boshlash</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/modules">
                  <Button variant="outline" size="lg">
                    Platforma imkoniyatlarini ko‘rish
                  </Button>
                </Link>
              </div>

              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>Manbaga tayangan huquqiy kontent</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                  <CheckCircle2 className="h-4 w-4 text-blue-600" />
                  <span>Faqat haqiqiy urinishdan o‘lchov</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                  <Lock className="h-4 w-4 text-[#B8862D]" />
                  <span>Shaxsiy materiallar RLS himoyasida</span>
                </div>
              </div>
            </div>

            {/* Original Product Preview Mockups (Namuna sifatida belgilangan) */}
            <div className="space-y-4 lg:col-span-5">
              <Card className="border-[#102A43]/20 dark:border-blue-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Namuna interfeys (Preview)
                  </span>
                  <StatusBadge tone="neutral" label="AI Teacher" />
                </div>
                <div className="mt-3 space-y-3 text-sm">
                  <div className="rounded-xl bg-[var(--bg-muted)] p-3">
                    <p className="text-xs font-semibold text-[var(--text-secondary)]">
                      Yuklangan material: Konstitutsiyaviy huquq konspekti
                    </p>
                    <p className="mt-1 text-[var(--text-primary)]">
                      “Mehnatga layoqatli fuqarolarning asosiy majburiyatlari qaysi bobda ko‘rsatilgan?”
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#D6A84F]/40 bg-[#D6A84F]/10 p-3">
                    <p className="text-xs font-semibold text-[#7A5612] dark:text-[#E8C476]">
                      Manbali javob • 14-sahifa
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-primary)]">
                      Javob faqat siz yuklagan materialning tegishli bo‘limidan olinadi; hujjatda yo‘q modda yoki sana to‘qib chiqarilmaydi.
                    </p>
                  </div>
                </div>
              </Card>

              <Card>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Namuna interfeys (Preview)
                  </span>
                  <StatusBadge tone="gold" label="Exam Simulator" />
                </div>
                <div className="mt-3 flex items-center justify-between rounded-xl bg-[var(--bg-muted)] px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-[var(--text-primary)]">
                    Server taymeri • Konfiguratsiya snapshot
                  </span>
                  <span className="font-mono font-semibold text-[#102A43] dark:text-blue-300">
                    --:--
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-6 gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div
                      key={n}
                      className={`rounded-lg py-1.5 text-center font-mono text-xs font-semibold ${
                        n <= 2
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : n === 3
                            ? "border border-[#D6A84F] bg-[#D6A84F]/20 text-[var(--text-primary)]"
                            : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {n}
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* 10 Modules */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Tayyorgarlikning barcha bosqichlari uchun 10 ta o‘zaro bog‘langan modul
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Har bir modul yagona profil va haqiqiy natijalar bazasi bilan ishlaydi.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modulesOverview.map((m) => {
              const Icon = m.icon;
              return (
                <Card key={m.title} className="flex flex-col gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#102A43]/10 text-[#102A43] dark:bg-blue-950 dark:text-blue-300">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    {m.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                    {m.desc}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
