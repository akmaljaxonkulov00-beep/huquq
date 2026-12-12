import Link from "next/link";
import { Button, Card } from "@/components/ui/primitives";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)] px-4">
      <Card className="max-w-md text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#B8862D] dark:text-[#D6A84F]">
          404 • Sahifa topilmadi
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
          So‘ralgan sahifa mavjud emas
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Manzil o‘zgartirilgan yoki noto‘g‘ri kiritilgan bo‘lishi mumkin.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/">
            <Button variant="outline">Bosh sahifa</Button>
          </Link>
          <Link href="/dashboard">
            <Button variant="primary">Kabinetga o‘tish</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
