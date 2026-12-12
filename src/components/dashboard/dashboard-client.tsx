"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Brain, ListChecks, Scale, Timer } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatUzDate } from "@/lib/utils";

interface DashboardData {
  profile: { full_name: string; xp_total: number; level: number; streak_days: number; target_university?: string } | null;
  readinessScore: number;
  levelInfo: { level: number; currentLevelXp: number; nextLevelXp: number; progressPercent: number };
  dueRevisionCount: number;
  weakTopics: Array<{ id: string; topic: string; mastery_score: number; attempts_count: number }>;
  todayTasks: Array<{ id: string; title: string; topic: string; due_date: string; estimated_minutes: number }>;
  recentTests: Array<{ id: string; score_percent: number; correct_count: number; total_questions: number; created_at: string; status: string }>;
  recentExams: Array<{ id: string; score_percent: number; correct_count: number; total_questions: number; created_at: string; status: string }>;
  resumableAiSessions: Array<{ id: string; title: string; mode: string; updated_at: string }>;
}

export function DashboardClient() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard");
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Dashboard ma'lumotlarini yuklab bo'lmadi.");
        return;
      }
      setData(json.data);
    } catch {
      setError("Server bilan bog'lanishda xato.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="O‘quvchi kabineti"
        description="Barcha ko‘rsatkichlar faqat sizning haqiqiy test, imtihon, kazus va takrorlash urinishlaringizdan hisoblanadi."
        breadcrumbs={[{ label: "Kabinet" }]}
      />

      {loading ? <LoadingSkeleton rows={4} /> : null}
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {!loading && !error && data ? (
        <div className="space-y-6">
          {/* Tezkor kirish */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link href="/ai-teacher">
              <Card className="h-full transition-colors hover:border-blue-400">
                <div className="flex items-center justify-between">
                  <Brain className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  <ArrowRight className="h-4 w-4 text-[var(--text-secondary)]" />
                </div>
                <p className="mt-3 font-semibold text-[var(--text-primary)]">AI Teacher</p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">Material asosida dars</p>
              </Card>
            </Link>
            <Link href="/smart-test">
              <Card className="h-full transition-colors hover:border-blue-400">
                <div className="flex items-center justify-between">
                  <ListChecks className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <ArrowRight className="h-4 w-4 text-[var(--text-secondary)]" />
                </div>
                <p className="mt-3 font-semibold text-[var(--text-primary)]">Smart Test</p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">Mavzu kesimida mashq</p>
              </Card>
            </Link>
            <Link href="/exam-simulator">
              <Card className="h-full transition-colors hover:border-blue-400">
                <div className="flex items-center justify-between">
                  <Timer className="h-5 w-5 text-[#B8862D] dark:text-[#E8C476]" />
                  <ArrowRight className="h-4 w-4 text-[var(--text-secondary)]" />
                </div>
                <p className="mt-3 font-semibold text-[var(--text-primary)]">Exam Simulator</p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">Vaqtli imtihon muhiti</p>
              </Card>
            </Link>
            <Link href="/kazus-lab">
              <Card className="h-full transition-colors hover:border-blue-400">
                <div className="flex items-center justify-between">
                  <Scale className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  <ArrowRight className="h-4 w-4 text-[var(--text-secondary)]" />
                </div>
                <p className="mt-3 font-semibold text-[var(--text-primary)]">Kazus Lab</p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">Vaziyatli masalalar</p>
              </Card>
            </Link>
          </div>

          {/* Asosiy KPI lar */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs font-medium text-[var(--text-secondary)]">Umumiy tayyorgarlik</p>
              <p className="mt-2 text-3xl font-bold text-[var(--text-primary)]">
                {data.readinessScore}%
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                O‘zlashtirilgan mavzular o‘rtachasi
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-[var(--text-secondary)]">XP va daraja</p>
              <p className="mt-2 text-3xl font-bold text-[var(--text-primary)]">
                {data.profile?.xp_total ?? 0} XP
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {data.levelInfo.level}-daraja • Keyingi darajagacha {data.levelInfo.nextLevelXp - data.levelInfo.currentLevelXp} XP
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-[var(--text-secondary)]">Takrorlash navbati</p>
              <p className="mt-2 text-3xl font-bold text-[var(--text-primary)]">
                {data.dueRevisionCount} ta
              </p>
              <Link href="/smart-revision" className="mt-1 inline-block text-xs text-blue-600 hover:underline dark:text-blue-400">
                Kartochkalarni ko‘rish
              </Link>
            </Card>
            <Card>
              <p className="text-xs font-medium text-[var(--text-secondary)]">Faollik ritmi</p>
              <p className="mt-2 text-3xl font-bold text-[var(--text-primary)]">
                {data.profile?.streak_days ?? 0} kun
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {data.profile?.target_university || "Maqsadli OTM tanlanmagan"}
              </p>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Bugungi shaxsiy vazifalar */}
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Bugungi shaxsiy vazifalar
                </h2>
                <Link href="/adaptive-learning" className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                  Rejani ochish
                </Link>
              </div>
              {data.todayTasks.length === 0 ? (
                <EmptyState
                  title="Hozircha faol vazifa yo‘q"
                  description="Adaptive Learning bo‘limidan real natijalaringizga ko‘ra haftalik reja tuzing."
                  action={
                    <Link href="/adaptive-learning">
                      <Button size="sm">Reja tuzish</Button>
                    </Link>
                  }
                />
              ) : (
                <ul className="space-y-2.5">
                  {data.todayTasks.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[var(--text-primary)]">{t.title}</p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {t.topic} • {t.estimated_minutes} daqiqa • Muddat: {formatUzDate(t.due_date)}
                        </p>
                      </div>
                      <StatusBadge tone="warning" label="Kutilmoqda" />
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {/* Zaif mavzular */}
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  E’tibor talab qiluvchi mavzular
                </h2>
                <Link href="/knowledge-map" className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                  Bilim xaritasi
                </Link>
              </div>
              {data.weakTopics.length === 0 ? (
                <EmptyState
                  title="Zaif mavzular hali aniqlanmadi"
                  description="Smart Test yoki Exam Simulator topshirganingizdan so‘ng mavzular kesimidagi tahlil bu yerda chiqadi."
                  action={
                    <Link href="/smart-test">
                      <Button size="sm">Smart Test boshlash</Button>
                    </Link>
                  }
                />
              ) : (
                <ul className="space-y-2.5">
                  {data.weakTopics.map((w) => (
                    <li
                      key={w.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[var(--text-primary)]">{w.topic}</p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {w.attempts_count} ta urinish asosida
                        </p>
                      </div>
                      <StatusBadge tone="danger" label={`${w.mastery_score}% — Zaif`} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Oxirgi test/imtihon natijalari */}
            <Card>
              <h2 className="mb-4 text-base font-bold text-[var(--text-primary)]">
                So‘nggi test va imtihon natijalari
              </h2>
              {data.recentTests.length === 0 && data.recentExams.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  Hali topshirilgan test yoki imtihonlar yo‘q.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.recentExams.map((ex) => (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[var(--text-primary)]">
                          Exam Simulator ({ex.correct_count}/{ex.total_questions})
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {formatUzDate(ex.created_at)}
                        </p>
                      </div>
                      <StatusBadge
                        tone={ex.status === "in_progress" ? "warning" : "gold"}
                        label={
                          ex.status === "in_progress"
                            ? "Davom etmoqda"
                            : `${ex.score_percent}%`
                        }
                      />
                    </div>
                  ))}
                  {data.recentTests.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[var(--text-primary)]">
                          Smart Test ({t.correct_count}/{t.total_questions})
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {formatUzDate(t.created_at)}
                        </p>
                      </div>
                      <StatusBadge
                        tone={t.status === "in_progress" ? "warning" : "success"}
                        label={
                          t.status === "in_progress"
                            ? "Davom etmoqda"
                            : `${t.score_percent}%`
                        }
                      />
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* AI Teacher sessiyalari */}
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Davom ettiriladigan AI Teacher sessiyalari
                </h2>
                <Link href="/materials" className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                  Materiallarim
                </Link>
              </div>
              {data.resumableAiSessions.length === 0 ? (
                <div className="flex items-center gap-3 rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-sm text-[var(--text-secondary)]">
                  <BookOpen className="h-5 w-5 shrink-0" />
                  <span>
                    PDF, DOCX yoki TXT konspekt yuklab, shaxsiy AI darsni boshlang.
                  </span>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {data.resumableAiSessions.map((s) => (
                    <li key={s.id}>
                      <Link
                        href={`/ai-teacher?sessionId=${s.id}`}
                        className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-sm hover:bg-[var(--bg-muted)]"
                      >
                        <div>
                          <p className="font-medium text-[var(--text-primary)]">{s.title}</p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            Rejim: {s.mode.toUpperCase()} • {formatUzDate(s.updated_at)}
                          </p>
                        </div>
                        <StatusBadge tone="neutral" label="Davom ettirish" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}
