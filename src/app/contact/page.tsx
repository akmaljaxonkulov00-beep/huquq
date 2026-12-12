import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { Card, PageHeader } from "@/components/ui/primitives";

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-page)]">
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <PageHeader
          title="Aloqa"
          description="Texnik yordam, kontent bo‘yicha takliflar yoki hamkorlik masalalari uchun murojaat kanallari."
          breadcrumbs={[{ label: "Bosh sahifa", href: "/" }, { label: "Aloqa" }]}
        />
        <Card className="space-y-3 text-sm text-[var(--text-secondary)]">
          <p>
            <strong className="text-[var(--text-primary)]">Qo‘llab-quvvatlash:</strong>{" "}
            Tizim administratori bilan bog‘lanish uchun platformadagi bildirishnomalar yoki loyiha hujjatlarida ko‘rsatilgan rasmiy manzildan foydalaning.
          </p>
          <p>
            <strong className="text-[var(--text-primary)]">Ma’lumotlar yangilanishi:</strong>{" "}
            Qonunchilik yoki OTM qabul talablarida noaniqlik sezsangiz, admin panel orqali tekshirilgan manba havolasi bilan xabar berishingiz mumkin.
          </p>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
