"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  Bell,
  BookOpen,
  Brain,
  Compass,
  FileText,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Map,
  Menu,
  Moon,
  Scale,
  ShieldCheck,
  Sun,
  Timer,
  User,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { useTheme } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";

const studentLinks = [
  { href: "/dashboard", label: "Bosh sahifa", icon: LayoutDashboard },
  { href: "/ai-teacher", label: "AI Teacher", icon: Brain },
  { href: "/materials", label: "Materiallarim", icon: FolderOpen },
  { href: "/smart-test", label: "Smart Test", icon: ListChecks },
  { href: "/exam-simulator", label: "Exam Simulator", icon: Timer },
  { href: "/adaptive-learning", label: "Tayyorgarlik rejasi", icon: Compass },
  { href: "/smart-revision", label: "Smart Revision", icon: BookOpen },
  { href: "/legal-tracker", label: "Legal Tracker", icon: FileText },
  { href: "/kazus-lab", label: "Kazus Lab", icon: Scale },
  { href: "/knowledge-map", label: "Bilim xaritasi", icon: Map },
  { href: "/admissions", label: "OTM yo‘riqchisi", icon: GraduationCap },
  { href: "/gamification", label: "XP va yutuqlar", icon: Award },
  { href: "/profile", label: "Profil va sozlamalar", icon: User },
];

export function AppShell({
  userEmail,
  userName,
  role,
  children,
}: {
  userEmail: string;
  userName: string;
  role: "student" | "admin";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<
    Array<{ id: string; title: string; body: string; is_read: boolean; action_url: string | null }>
  >([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/notifications")
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.ok) {
          setNotifications(json.data.notifications ?? []);
          setUnreadCount(Number(json.data.unreadCount ?? 0));
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [pathname]);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/auth/login");
    router.refresh();
  };

  const renderNav = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <Link href="/dashboard" onClick={onNavigate} className="flex items-center gap-2.5 px-2">
          <BrandMark />
          <div>
            <span className="block text-base font-bold leading-none text-[var(--text-primary)]">
              HuquqLab
            </span>
            <span className="mt-0.5 block text-[11px] text-[var(--text-secondary)]">
              Abituriyent kabineti
            </span>
          </div>
        </Link>

        <nav className="space-y-1" aria-label="Kabinet menyusi">
          {studentLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#102A43] text-white dark:bg-blue-600"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}

          {role === "admin" ? (
            <Link
              href="/admin"
              onClick={onNavigate}
              className={cn(
                "mt-3 flex items-center gap-2.5 rounded-xl border border-[#D6A84F]/50 px-3 py-2 text-sm font-semibold transition-colors",
                pathname.startsWith("/admin")
                  ? "bg-[#D6A84F]/20 text-[var(--text-primary)]"
                  : "text-[#8A5F10] hover:bg-[#D6A84F]/10 dark:text-[#E8C476]"
              )}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Admin panel</span>
            </Link>
          ) : null}
        </nav>
      </div>

      <div className="border-t border-[var(--border-subtle)] pt-4">
        <div className="mb-3 px-2">
          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{userName}</p>
          <p className="truncate text-xs text-[var(--text-secondary)]">{userEmail}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setNotifOpen(!notifOpen)}
            aria-label="Bildirishnomalar"
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 ? (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Mavzuni o'zgartirish"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
          >
            {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-rose-600"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Chiqish</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-page)]">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{renderNav()}</div>
      </aside>

      {/* Mobile header + drawer */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 lg:hidden">
          <Link href="/dashboard" className="flex items-center gap-2">
            <BrandMark className="h-7 w-7" />
            <span className="font-bold text-[var(--text-primary)]">HuquqLab</span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Mavzuni o'zgartirish"
              className="rounded-lg border border-[var(--border-subtle)] p-2"
            >
              {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Menyuni ochish"
              className="rounded-lg border border-[var(--border-subtle)] p-2"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        {drawerOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 h-full w-72 overflow-y-auto bg-[var(--bg-surface)] shadow-xl">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Menyuni yopish"
                className="absolute right-3 top-3 rounded-lg p-1.5 hover:bg-[var(--bg-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
              {renderNav(() => setDrawerOpen(false))}
            </div>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      {notifOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setNotifOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-full max-w-sm flex-col bg-[var(--bg-surface)] p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                Bildirishnomalar ({unreadCount})
              </h2>
              <div className="flex items-center gap-2">
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => void markAllRead()}
                    className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Barchasini o‘qilgan
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Yopish"
                  className="rounded-lg p-1 hover:bg-[var(--bg-muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="mt-3 flex-1 space-y-2 overflow-y-auto text-xs">
              {notifications.length === 0 ? (
                <p className="py-8 text-center text-[var(--text-secondary)]">
                  Hozircha bildirishnomalar yo‘q.
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-3 ${
                      n.is_read
                        ? "border-[var(--border-subtle)] opacity-75"
                        : "border-blue-300 bg-blue-50/50 dark:border-blue-800 dark:bg-blue-950/30"
                    }`}
                  >
                    <p className="font-semibold text-[var(--text-primary)]">{n.title}</p>
                    <p className="mt-1 text-[var(--text-secondary)]">{n.body}</p>
                    {n.action_url ? (
                      <Link
                        href={n.action_url}
                        onClick={() => setNotifOpen(false)}
                        className="mt-1.5 inline-block text-blue-600 hover:underline dark:text-blue-400"
                      >
                        Ochish →
                      </Link>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
