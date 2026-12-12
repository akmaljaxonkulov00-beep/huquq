import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { Card, PageHeader } from "@/components/ui/primitives";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-page)]">
      <PublicHeader />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <PageHeader
          title="Foydalanish shartlari"
          breadcrumbs={[{ label: "Bosh sahifa", href: "/" }, { label: "Foydalanish shartlari" }]}
        />
        <Card className="space-y-4 text-sm leading-relaxed text-[var(--text-secondary)]">
          <p>
            HuquqLab platformasi huquq fanidan tayyorgarlik ko‘rayotgan abituriyentlar uchun o‘quv vositasi hisoblanadi. AI Teacher va Kazus Lab javoblari rasmiy yuridik maslahat emas.
          </p>
          <p>
            Foydalanuvchi faqat mualliflik huquqini buzmaydigan va qonunchilikka zid bo‘lmagan o‘quv materiallarini yuklashga mas’uldir.
          </p>
          <p>
            Tizim xavfsizligini buzishga urinish, XP yoki reytingni sun’iy oshirish harakatlari cheklanadi.
          </p>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
