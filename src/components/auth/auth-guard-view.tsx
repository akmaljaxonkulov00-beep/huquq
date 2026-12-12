import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedContext, type AuthenticatedContext } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";
import { Button, Card } from "@/components/ui/primitives";

export async function ProtectedLayoutShell({
  requireAdmin = false,
  children,
}: {
  requireAdmin?: boolean;
  children: (user: AuthenticatedContext) => React.ReactNode;
}) {
  const auth = await getAuthenticatedContext();

  if (auth.status === "unconfigured") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)] px-4">
        <Card className="max-w-lg space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B8862D] dark:text-[#D6A84F]">
            Muhit sozlanishi kerak
          </p>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            Supabase ma’lumotlar bazasi va Auth ulanmagan
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Kabinet va modullardan foydalanish uchun <code className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5">.env.local</code> faylida{" "}
            <code className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_URL</code> va{" "}
            <code className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> qiymatlarini kiriting hamda migratsiyalarni ishga tushiring.
          </p>
          <div className="flex gap-3">
            <Link href="/">
              <Button variant="outline">Bosh sahifaga qaytish</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (auth.status === "unauthenticated") {
    redirect("/auth/login");
  }

  if (auth.status === "suspended") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)] px-4">
        <Card className="max-w-md text-center">
          <h1 className="text-xl font-bold text-rose-600">Hisob cheklangan</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Hisobingiz vaqtincha bloklangan yoki o‘chirilgan.
          </p>
          <div className="mt-5">
            <Link href="/">
              <Button variant="outline">Bosh sahifa</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (requireAdmin && auth.user.role !== "admin") {
    return (
      <AppShell
        userEmail={auth.user.email}
        userName={auth.user.fullName}
        role={auth.user.role}
      >
        <Card className="mx-auto max-w-lg text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">
            403 • Ruxsat yo‘q
          </p>
          <h1 className="mt-2 text-xl font-bold text-[var(--text-primary)]">
            Faqat administratorlar uchun
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Ushbu bo‘limga kirish uchun admin roli talab qilinadi.
          </p>
          <div className="mt-5">
            <Link href="/dashboard">
              <Button>Kabinetga qaytish</Button>
            </Link>
          </div>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      userEmail={auth.user.email}
      userName={auth.user.fullName}
      role={auth.user.role}
    >
      {children(auth.user)}
    </AppShell>
  );
}
