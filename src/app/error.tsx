"use client";

import { Button, Card } from "@/components/ui/primitives";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)] px-4">
      <Card className="max-w-md text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-rose-600">
          Tizim xatosi
        </p>
        <h1 className="mt-2 text-xl font-bold text-[var(--text-primary)]">
          Kutilmagan xatolik yuz berdi
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {error.message || "Sahifani yuklashda muammo yuzaga keldi."}
        </p>
        <div className="mt-6 flex justify-center">
          <Button onClick={reset}>Qayta yuklash</Button>
        </div>
      </Card>
    </div>
  );
}
