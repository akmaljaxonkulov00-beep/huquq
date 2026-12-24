"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";
import { formatUzDate } from "@/lib/utils";

interface RevisionCard {
  id: string;
  topic: string;
  source_type: string;
  front_text: string;
  back_text: string;
  article_ref: string | null;
  interval_days: number;
  next_review_at: string;
  status: string;
}

export function SmartRevisionClient() {
  const { pushToast } = useToast();
  const [dueCards, setDueCards] = useState<RevisionCard[]>([]);
  const [allCards, setAllCards] = useState<RevisionCard[]>([]);
  const [retentionRate, setRetentionRate] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);

  // Create card state
  const [topic, setTopic] = useState("");
  const [frontText, setFrontText] = useState("");
  const [backText, setBackText] = useState("");
  const [articleRef, setArticleRef] = useState("");
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/revision");
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Kartochkalarni yuklab bo'lmadi.");
        return;
      }
      setDueCards(json.data.dueCards ?? []);
      setAllCards(json.data.allCards ?? []);
      setRetentionRate(json.data.retentionRate ?? 0);
      setShowAnswer(false);
    } catch {
      setError("Server bilan bog'lanishda xatolik.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleRate = async (cardId: string, rating: "know" | "partial" | "relearn") => {
    const res = await fetch("/api/revision/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId, rating }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      pushToast({ kind: "error", title: "Saqlanmadi", description: json.error?.message });
      return;
    }
    pushToast({
      kind: "success",
      title: `Keyingi takrorlash: ${json.data.schedule.nextIntervalDays} kundan so'ng`,
    });
    await load();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/revision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          sourceType: "manual",
          frontText,
          backText,
          articleRef: articleRef || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Qo'shilmadi", description: json.error?.message });
        return;
      }
      setTopic("");
      setFrontText("");
      setBackText("");
      setArticleRef("");
      pushToast({ kind: "success", title: "Kartochka qo'shildi" });
      await load();
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteCard = async (id: string) => {
    const res = await fetch(`/api/revision?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      pushToast({ kind: "info", title: "Kartochka o‘chirildi" });
      await load();
    }
  };

  const activeCard = dueCards[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Revision — Aqlli takrorlash"
        description="Xato savollar, huquqiy atamalar va moddalarni 1/3/7/14/30 kunlik spaced repetition usulida mustahkamlang."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "Smart Revision" }]}
      />

      {loading ? <LoadingSkeleton rows={3} /> : null}
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {!loading && !error ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="grid gap-3 sm:grid-cols-3">
              <Card>
                <p className="text-xs text-[var(--text-secondary)]">Bugungi navbat</p>
                <p className="mt-1 text-2xl font-bold">{dueCards.length} ta</p>
              </Card>
              <Card>
                <p className="text-xs text-[var(--text-secondary)]">Jami kartochkalar</p>
                <p className="mt-1 text-2xl font-bold">{allCards.length} ta</p>
              </Card>
              <Card>
                <p className="text-xs text-[var(--text-secondary)]">Eslab qolish ko‘rsatkichi</p>
                <p className="mt-1 text-2xl font-bold">{retentionRate}%</p>
              </Card>
            </div>

            {activeCard ? (
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge tone="gold" label={activeCard.topic} />
                  <span className="text-xs text-[var(--text-secondary)]">
                    Joriy interval: {activeCard.interval_days} kun
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--bg-muted)] p-4">
                  <p className="text-xs font-semibold uppercase text-[var(--text-secondary)]">
                    Savol / Atama
                  </p>
                  <p className="mt-1.5 text-base font-semibold text-[var(--text-primary)]">
                    {activeCard.front_text}
                  </p>
                </div>

                {showAnswer ? (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100">
                      <p className="whitespace-pre-wrap">{activeCard.back_text}</p>
                      {activeCard.article_ref ? (
                        <p className="mt-2 text-xs opacity-80">Manba: {activeCard.article_ref}</p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => void handleRate(activeCard.id, "relearn")}
                      >
                        Qayta o‘rganish (1 kun)
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleRate(activeCard.id, "partial")}
                      >
                        Qisman bilaman
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => void handleRate(activeCard.id, "know")}
                      >
                        Aniq bilaman
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button onClick={() => setShowAnswer(true)}>Javobni ko‘rish</Button>
                )}
              </Card>
            ) : (
              <EmptyState
                title="Bugun takrorlanadigan kartochkalar qolmadi"
                description="Smart Testda xato qilgan savollaringiz avtomatik qo‘shiladi yoki o‘ng tomondan yangi kartochka yaratishingiz mumkin."
              />
            )}
          </div>

          <div className="space-y-4 lg:col-span-5">
            <Card>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Yangi flashcard qo‘shish
              </h2>
              <form onSubmit={handleCreate} className="mt-3 space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Mavzu (masalan: Fuqarolik huquqi)"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Old tomoni: Atama, modda yoki savol"
                  value={frontText}
                  onChange={(e) => setFrontText(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Orqa tomoni: Ta'rif yoki javob"
                  value={backText}
                  onChange={(e) => setBackText(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Modda / manba (ixtiyoriy)"
                  value={articleRef}
                  onChange={(e) => setArticleRef(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
                <Button type="submit" disabled={creating} className="w-full">
                  <Plus className="h-4 w-4" />
                  <span>{creating ? "Saqlanmoqda..." : "Kartochka qo‘shish"}</span>
                </Button>
              </form>
            </Card>

            {allCards.length > 0 ? (
              <Card>
                <h3 className="mb-2 text-sm font-bold text-[var(--text-primary)]">
                  Barcha kartochkalar ({allCards.length})
                </h3>
                <ul className="max-h-64 space-y-2 overflow-y-auto text-xs">
                  {allCards.slice(0, 15).map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-2.5"
                    >
                      <span className="truncate pr-2 font-medium">{c.front_text}</span>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-[var(--text-secondary)]">
                          {formatUzDate(c.next_review_at)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCard(c.id)}
                          aria-label="Kartochkani o'chirish"
                          className="text-rose-600 hover:opacity-80"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
