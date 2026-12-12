import Link from "next/link";
import { BrandMark } from "@/components/layout/brand-mark";

export function PublicFooter() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div>
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark />
            <span className="text-lg font-bold text-[var(--text-primary)]">
              HuquqLab
            </span>
          </Link>
          <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
            Huquq fanidan milliy sertifikat hamda TDYU, JIDU va boshqa OTMlarga
            kirishga tayyorgarlik ko‘rayotgan abituriyentlar uchun o‘zbek tilidagi
            tizimli ta’lim platformasi.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
            Platforma
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
            <li><Link href="/modules" className="hover:text-[var(--text-primary)]">10 ta modul</Link></li>
            <li><Link href="/about" className="hover:text-[var(--text-primary)]">Platforma haqida</Link></li>
            <li><Link href="/faq" className="hover:text-[var(--text-primary)]">Ko‘p beriladigan savollar</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
            Huquqiy hujjatlar
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
            <li><Link href="/privacy" className="hover:text-[var(--text-primary)]">Maxfiylik siyosati</Link></li>
            <li><Link href="/terms" className="hover:text-[var(--text-primary)]">Foydalanish shartlari</Link></li>
            <li><Link href="/contact" className="hover:text-[var(--text-primary)]">Aloqa</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
            O‘quv eslatmasi
          </h3>
          <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
            Platformadagi AI tahlillar va izohlar o‘quv maqsadida taqdim etiladi
            va rasmiy yuridik maslahat o‘rnini bosmaydi.
          </p>
        </div>
      </div>
      <div className="border-t border-[var(--border-subtle)] py-4 text-center text-xs text-[var(--text-secondary)]">
        © {new Date().getFullYear()} HuquqLab. Barcha huquqlar himoyalangan.
      </div>
    </footer>
  );
}
