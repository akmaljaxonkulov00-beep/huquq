import Link from "next/link";
import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { Button, Card, PageHeader } from "@/components/ui/primitives";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-page)]">
      <PublicHeader />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <PageHeader
          title="HuquqLab haqida"
          description="Huquq fanidan milliy sertifikat va oliy ta’lim muassasalariga kirishga tayyorlanayotgan abituriyentlar uchun yaratilgan shaxsiylashtirilgan o‘zbek tilidagi EdTech platformasi."
          breadcrumbs={[{ label: "Bosh sahifa", href: "/" }, { label: "Platforma haqida" }]}
        />
        <div className="space-y-4">
          <Card>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">Asosiy tamoyillarimiz</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[var(--text-secondary)]">
              <li>O‘zbek tili birinchi o‘rinda: barcha tushuntirish, kazus tahlili va navigatsiya ravon o‘zbek tilida.</li>
              <li>Manbaga sodiqlik: qonun moddasi, imtihon standarti yoki qabul imtiyozi hech qachon taxminan to‘qib chiqarilmaydi.</li>
              <li>Shaffof o‘lchov: tayyorgarlik darajasi va XP faqat haqiqiy urinishlaringizdan hisoblanadi.</li>
            </ul>
          </Card>
          <div className="pt-2">
            <Link href="/auth/register">
              <Button>Ro‘yxatdan o‘tish</Button>
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
