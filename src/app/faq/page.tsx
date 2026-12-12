import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { Card, PageHeader } from "@/components/ui/primitives";

const faqs = [
  {
    q: "AI Teacher umumiy internetdan javob to‘qib beradimi?",
    a: "Yo‘q. AI Teacher siz yuklagan PDF, DOCX yoki TXT faylga tayanadi. Agar javob materialda bo‘lmasa, 'Yuklangan materialda bu savolga javob topilmadi' deb ochiq aytadi.",
  },
  {
    q: "Exam Simulator vaqti brauzerni yangilaganda buziladimi?",
    a: "Yo‘q. Taymer server deadline asosida ishlaydi va barcha belgilangan javoblaringiz bazaga saqlanib boradi. Sahifa yangilanganda sessiya tiklanadi.",
  },
  {
    q: "Milliy sertifikat imtihoni formati o‘zgarsa nima bo‘ladi?",
    a: "Imtihon savollar soni, vaqt va baholash qoidalari kod ichida qotirilmagan — administratorlar admin panel orqali rasmiy manbaga moslab yangilashi mumkin.",
  },
  {
    q: "Yuklagan konspekt va fayllarimni boshqa talabalar ko‘ra oladimi?",
    a: "Yo‘q. Barcha shaxsiy fayllar private storage bucketda va Row Level Security (RLS) siyosati ostida saqlanadi.",
  },
];

export default function FaqPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-page)]">
      <PublicHeader />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <PageHeader
          title="Ko‘p beriladigan savollar (FAQ)"
          breadcrumbs={[{ label: "Bosh sahifa", href: "/" }, { label: "FAQ" }]}
        />
        <div className="space-y-4">
          {faqs.map((item) => (
            <Card key={item.q}>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{item.q}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {item.a}
              </p>
            </Card>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
