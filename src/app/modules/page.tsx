import Link from "next/link";
import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { Button, Card, PageHeader } from "@/components/ui/primitives";

const details = [
  {
    name: "1. AI Teacher",
    text: "PDF, DOCX va TXT materiallarni xavfsiz ajratib oladi, bo‘laklaydi va dars, savol-javob, test hamda imtihon rejimlarida manbali javob beradi.",
  },
  {
    name: "2. Smart Test",
    text: "Bo‘lim, mavzu, qiyinlik va xatolar banki bo‘yicha test tuzish; avtomatik aralashtirish va batafsil izohlar.",
  },
  {
    name: "3. Exam Simulator",
    text: "Server timestampga tayanuvchi taymer, raqamli navigator, savollarni flag qilish, refreshdan keyin tiklash va admin sozlaydigan imtihon konfiguratsiyasi.",
  },
  {
    name: "4. Adaptive Learning",
    text: "Diagnostika va urinishlar natijasiga ko‘ra har bir mavzu uchun mastery score va haftalik tayyorgarlik rejasini tuzadi.",
  },
  {
    name: "5. Smart Revision",
    text: "Xato savollar va huquqiy atamalardan 1/3/7/14/30 kunlik spaced repetition kartochkalari.",
  },
  {
    name: "6. Legal Tracker",
    text: "Qonunchilik hujjatlarining eski va yangi versiyalarini moddalar bo‘yicha solishtirish hamda rasmiy manbani ko‘rsatish.",
  },
  {
    name: "7. Kazus Lab",
    text: "Huquqiy vaziyatlarni matn shaklida yechish va muammo, norma, qo‘llash hamda xulosa mezonlari bo‘yicha baholash.",
  },
  {
    name: "8. Knowledge Map",
    text: "Kuchli, o‘rtacha va zaif mavzularni rang, ikonka va foiz ko‘rsatkichlari bilan aks ettiruvchi bilim xaritasi.",
  },
  {
    name: "9. Admission Navigator",
    text: "Universitetlar, yo‘nalishlar, ta’lim shakli, qabul fanlari va tekshirilgan manba sanasi bilan taqqoslash.",
  },
  {
    name: "10. Gamification",
    text: "Serverda tasdiqlangan faoliyatdan hisoblanadigan XP, darajalar, yutuqlar va ixtiyoriy haftalik reyting.",
  },
];

export default function ModulesPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-page)]">
      <PublicHeader />
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <PageHeader
          title="Platformaning 10 ta asosiy moduli"
          description="Har bir modul abituriyentning haqiqiy ehtiyojiga moslangan va yagona progress tizimiga ulangan."
          breadcrumbs={[{ label: "Bosh sahifa", href: "/" }, { label: "Modullar" }]}
          actions={
            <Link href="/auth/register">
              <Button>Bepul boshlash</Button>
            </Link>
          }
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {details.map((d) => (
            <Card key={d.name}>
              <h2 className="text-base font-bold text-[var(--text-primary)]">{d.name}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {d.text}
              </p>
            </Card>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
