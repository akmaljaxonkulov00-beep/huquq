"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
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

interface TopicProgress {
  id: string;
  subject: string;
  topic: string;
  attempts_count: number;
  correct_count: number;
  mastery_score: number;
  confidence_level: number;
  band: "strong" | "average" | "weak";
  last_practiced_at: string | null;
}

export function KnowledgeMapClient() {
  const [topics, setTopics] = useState<TopicProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/knowledge-map");
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Bilim xaritasini yuklab bo'lmadi.");
        return;
      }
      setTopics(json.data.topics ?? []);
    } catch {
      setError("Server bilan bog'lanishda xatolik.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Knowledge Map — Bilim xaritasi"
        description="Mavzular bo‘yicha kuchli, o‘rtacha va zaif darajalar faqat real urinishlar asosida hisoblanadi."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "Bilim xaritasi" }]}
      />

      {loading ? <LoadingSkeleton rows={3} /> : null}
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {!loading && !error && topics.length === 0 ? (
        <EmptyState
          title="Bilim xaritasi hali shakllanmagan"
          description="Smart Test, Exam Simulator yoki Kazus Lab orqali mashqlarni bajarganingizda mavzular xaritasi to‘ldiriladi."
          action={
            <Link href="/smart-test">
              <Button>Smart Test boshlash</Button>
            </Link>
          }
        />
      ) : null}

      {!loading && !error && topics.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {topics.map((t) => (
            <Card key={t.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">{t.subject}</p>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">{t.topic}</h2>
                </div>
                <StatusBadge
                  tone={
                    t.band === "strong"
                      ? "success"
                      : t.band === "average"
                        ? "warning"
                        : "danger"
                  }
                  label={
                    t.band === "strong"
                      ? "Kuchli"
                      : t.band === "average"
                        ? "O'rtacha"
                        : "Zaif"
                  }
                />
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                <div
                  className={`h-full rounded-full ${
                    t.band === "strong"
                      ? "bg-emerald-600"
                      : t.band === "average"
                        ? "bg-amber-500"
                        : "bg-rose-600"
                  }`}
                  style={{ width: `${Math.min(100, Math.max(4, t.mastery_score))}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>O‘zlashtirish: {t.mastery_score}%</span>
                <span>
                  {t.correct_count}/{t.attempts_count} to‘g‘ri
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Ishonchlilik: {t.confidence_level}% • Oxirgi mashq:{" "}
                {formatUzDate(t.last_practiced_at)}
              </p>
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}
