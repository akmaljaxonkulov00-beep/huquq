"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
} from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";
import { useTheme } from "@/components/providers/theme-provider";

export function ProfileClient() {
  const router = useRouter();
  const { pushToast } = useToast();
  const { setTheme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [targetUniversity, setTargetUniversity] = useState("");
  const [targetExamType, setTargetExamType] = useState<"milliy_sertifikat" | "dtm_otm" | "both">("milliy_sertifikat");
  const [bio, setBio] = useState("");
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(45);
  const [weeklyGoalTests, setWeeklyGoalTests] = useState(5);
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [themePref, setThemePref] = useState<"light" | "dark" | "system">("system");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/profile");
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Profilni yuklab bo'lmadi.");
        return;
      }
      const p = json.data.profile;
      const s = json.data.settings;
      setFullName(p?.full_name ?? "");
      setEmail(p?.email ?? json.data.user?.email ?? "");
      setPhone(p?.phone ?? "");
      setTargetUniversity(p?.target_university ?? "");
      setTargetExamType(p?.target_exam_type ?? "milliy_sertifikat");
      setBio(p?.bio ?? "");
      setDailyGoalMinutes(s?.daily_goal_minutes ?? 45);
      setWeeklyGoalTests(s?.weekly_goal_tests ?? 5);
      setLeaderboardOptIn(Boolean(s?.leaderboard_opt_in));
      setEmailNotifications(Boolean(s?.email_notifications ?? true));
      setThemePref(s?.theme ?? "system");
    } catch {
      setError("Tarmoq xatosi.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone: phone || null,
          targetUniversity: targetUniversity || null,
          targetExamType,
          bio,
          dailyGoalMinutes: Number(dailyGoalMinutes),
          weeklyGoalTests: Number(weeklyGoalTests),
          leaderboardOptIn,
          emailNotifications,
          theme: themePref,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Saqlanmadi", description: json.error?.message });
        return;
      }
      setTheme(themePref);
      pushToast({ kind: "success", title: "Profil va sozlamalar saqlandi" });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    const res = await fetch("/api/profile", { method: "DELETE" });
    if (res.ok) {
      pushToast({ kind: "info", title: "Hisob o'chirildi" });
      router.push("/");
      router.refresh();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profil va sozlamalar"
        description="Shaxsiy maqsadlar, maxfiylik, ma'lumotlarni eksport qilish va hisob boshqaruvi."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "Profil" }]}
      />

      {loading ? <LoadingSkeleton rows={3} /> : null}
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {!loading && !error ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="prof-name" className="block text-sm font-medium">
                    Ism va familiya
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-email" className="block text-sm font-medium">
                    Email
                  </label>
                  <input
                    id="prof-email"
                    type="email"
                    disabled
                    value={email}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3 py-2 text-sm opacity-75"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="prof-uni" className="block text-sm font-medium">
                    Maqsadli OTM
                  </label>
                  <input
                    id="prof-uni"
                    type="text"
                    value={targetUniversity}
                    onChange={(e) => setTargetUniversity(e.target.value)}
                    placeholder="Masalan: TDYU yoki JIDU"
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-exam" className="block text-sm font-medium">
                    Tayyorgarlik yo‘nalishi
                  </label>
                  <select
                    id="prof-exam"
                    value={targetExamType}
                    onChange={(e) =>
                      setTargetExamType(e.target.value as "milliy_sertifikat" | "dtm_otm" | "both")
                    }
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  >
                    <option value="milliy_sertifikat">Milliy sertifikat</option>
                    <option value="dtm_otm">OTM kirish imtihoni</option>
                    <option value="both">Ikkalasi birga</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="prof-mins" className="block text-sm font-medium">
                    Kunlik maqsad (daq.)
                  </label>
                  <input
                    id="prof-mins"
                    type="number"
                    min={10}
                    max={480}
                    value={dailyGoalMinutes}
                    onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-tests" className="block text-sm font-medium">
                    Haftalik test maqsadi
                  </label>
                  <input
                    id="prof-tests"
                    type="number"
                    min={1}
                    max={50}
                    value={weeklyGoalTests}
                    onChange={(e) => setWeeklyGoalTests(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-theme" className="block text-sm font-medium">
                    Interfeys mavzusi
                  </label>
                  <select
                    id="prof-theme"
                    value={themePref}
                    onChange={(e) => setThemePref(e.target.value as "light" | "dark" | "system")}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  >
                    <option value="system">Tizim bo‘yicha</option>
                    <option value="light">Yorug‘ (Light)</option>
                    <option value="dark">Tungi (Dark)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={leaderboardOptIn}
                    onChange={(e) => setLeaderboardOptIn(e.target.checked)}
                  />
                  <span>Haftalik ixtiyoriy reytingda ismim ko‘rinishiga roziman</span>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={emailNotifications}
                    onChange={(e) => setEmailNotifications(e.target.checked)}
                  />
                  <span>O‘quv eslatmalarini qabul qilish</span>
                </label>
              </div>

              <Button type="submit" disabled={saving}>
                {saving ? "Saqlanmoqda..." : "O‘zgarishlarni saqlash"}
              </Button>
            </form>
          </Card>

          <div className="space-y-4">
            <Card>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Ma’lumotlarni eksport qilish
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Barcha test, imtihon, kazus, kartochka va XP yozuvlaringizni JSON fayl sifatida yuklab oling.
              </p>
              <a href="/api/profile/export" className="mt-4 inline-block">
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4" />
                  <span>JSON eksport</span>
                </Button>
              </a>
            </Card>

            <Card className="border-rose-200 dark:border-rose-900">
              <h2 className="text-base font-bold text-rose-700 dark:text-rose-400">
                Hisobni o‘chirish
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Hisobingiz va shaxsiy ma’lumotlaringiz o‘chiriladi. Bu amalni qaytarib bo‘lmaydi.
              </p>
              {!confirmDelete ? (
                <Button
                  variant="danger"
                  size="sm"
                  className="mt-4"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Hisobni o‘chirish</span>
                </Button>
              ) : (
                <div className="mt-4 flex gap-2">
                  <Button variant="danger" size="sm" onClick={handleDeleteAccount}>
                    Ha, o‘chirishni tasdiqlayman
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setConfirmDelete(false)}>
                    Bekor qilish
                  </Button>
                </div>
              )}
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}
