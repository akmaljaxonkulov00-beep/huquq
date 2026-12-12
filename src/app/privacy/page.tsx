import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { Card, PageHeader } from "@/components/ui/primitives";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-page)]">
      <PublicHeader />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <PageHeader
          title="Maxfiylik siyosati"
          breadcrumbs={[{ label: "Bosh sahifa", href: "/" }, { label: "Maxfiylik siyosati" }]}
        />
        <Card className="space-y-4 text-sm leading-relaxed text-[var(--text-secondary)]">
          <p>
            HuquqLab foydalanuvchidan faqat ta’lim jarayoni va autentifikatsiya uchun zarur bo‘lgan minimal ma’lumotlarni (ism, email, o‘quv maqsadi va urinish natijalari) yig‘adi.
          </p>
          <p>
            Yuklangan o‘quv materiallari shaxsiy private bucketda saqlanadi va Row Level Security (RLS) orqali faqat fayl egasi hamda vakolatli tizim jarayonlari uchun ochiq bo‘ladi.
          </p>
          <p>
            Foydalanuvchi istalgan vaqtda Profil va sozlamalar sahifasidan o‘z ma’lumotlarini JSON formatida eksport qilishi yoki hisobini o‘chirishi mumkin.
          </p>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
