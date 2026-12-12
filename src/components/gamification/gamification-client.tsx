"use client";

import React, { useEffect, useState } from "react";
import { Award } from "lucide-react";
import {
  Card,
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatUzDateTime } from "@/lib/utils";

interface GamificationData {
  xpTotal: number;
  levelInfo: { level: number; currentLevelXp: number; nextLevelXp: number; progressPercent: number };
  streakDays: number;
  streakMessage: string;
  leaderboardOptIn: boolean;
  xpHistory: Array<{ id: string; xp_amount: number; reason: string; created_at: string }>;
  achievements: Array<{ id: string; code: string; title: string; description: string; xp_reward: number }>;
  earnedAchievements: Array<{ achievement_id: string; earned_at: string }>;
  leaderboard: Array<{ display_name: string; weekly_xp: number; user_id: string }>;
}

export function GamificationClient() {
  const [data, setData] = useState<GamificationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/gamification");
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Gamification ma'lumotlarini yuklab bo'lmadi.");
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

  const earnedSet = new Set((data?.earnedAchievements ?? []).map((e) => e.achievement_id));

  return (
    <div className="space-y-6">
      <PageHeader
        title="XP, darajalar va yutuqlar"
        description="XP faqat serverda tasdiqlangan real test, imtihon, kazus, takrorlash va AI Teacher faoliyatidan hisoblanadi."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "XP va yutuqlar" }]}
      />

      {loading ? <LoadingSkeleton rows={3} /> : null}
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {!loading && !error && data ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <p className="text-xs text-[var(--text-secondary)]">Jami XP</p>
              <p className="mt-1 text-3xl font-bold">{data.xpTotal} XP</p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {data.levelInfo.level}-daraja ({data.levelInfo.progressPercent}%)
              </p>
            </Card>
            <Card className="md:col-span-2">
              <p className="text-xs text-[var(--text-secondary)]">Tayyorgarlik ritmi</p>
              <p className="mt-1 text-xl font-bold">{data.streakDays} kun</p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">{data.streakMessage}</p>
            </Card>
          </div>

          <Card>
            <h2 className="mb-3 text-base font-bold text-[var(--text-primary)]">Yutuqlar</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {data.achievements.map((a) => {
                const earned = earnedSet.has(a.id);
                return (
                  <div
                    key={a.id}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 ${
                      earned
                        ? "border-[#D6A84F]/60 bg-[#D6A84F]/10"
                        : "border-[var(--border-subtle)] opacity-75"
                    }`}
                  >
                    <Award className="mt-0.5 h-5 w-5 shrink-0 text-[#B8862D] dark:text-[#E8C476]" />
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-[var(--text-primary)]">{a.title}</p>
                        <StatusBadge
                          tone={earned ? "gold" : "neutral"}
                          label={earned ? "Olingan" : `+${a.xp_reward} XP`}
                        />
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">{a.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="mb-3 text-base font-bold text-[var(--text-primary)]">
                Tasdiqlangan XP tarixi
              </h2>
              {data.xpHistory.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  Hali XP operatsiyalari yo‘q.
                </p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {data.xpHistory.map((tx) => (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-2.5"
                    >
                      <div>
                        <p className="font-medium text-[var(--text-primary)]">{tx.reason}</p>
                        <p className="text-[var(--text-secondary)]">{formatUzDateTime(tx.created_at)}</p>
                      </div>
                      <StatusBadge tone="success" label={`+${tx.xp_amount} XP`} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Haftalik reyting (ixtiyoriy)
                </h2>
                <StatusBadge
                  tone={data.leaderboardOptIn ? "success" : "neutral"}
                  label={data.leaderboardOptIn ? "Ishtirok yoqilgan" : "Yopiq"}
                />
              </div>
              {data.leaderboard.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  Hozircha reytingda ochiq ishtirokchilar yo‘q. Profil sozlamalaridan ishtirokni yoqishingiz mumkin.
                </p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {data.leaderboard.map((row, idx) => (
                    <li
                      key={row.user_id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-2.5"
                    >
                      <span className="font-semibold">
                        {idx + 1}. {row.display_name}
                      </span>
                      <span className="font-mono font-bold">{row.weekly_xp} XP</span>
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
