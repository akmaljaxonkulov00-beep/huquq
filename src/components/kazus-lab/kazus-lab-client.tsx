"use client";

import React, { useEffect, useState } from "react";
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
import { formatUzDateTime } from "@/lib/utils";
import type { KazusEvaluationOutput } from "@/services/kazus.service";

interface KazusCase {
  id: string;
  title: string;
  topic: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  facts: string;
  question_prompt: string;
  rubric: Array<{ criterion: string; max_points: number }>;
  verified_articles: string[];
  source_name: string;
  is_demo: boolean;
}

interface KazusAttempt {
  id: string;
  total_score: number;
  max_score: number;
  ai_evaluation: KazusEvaluationOutput;
  uncertainty_disclosed: boolean;
  created_at: string;
  case_scenarios?: { title?: string; topic?: string };
}

export function KazusLabClient() {
  const { pushToast } = useToast();
  const [cases, setCases] = useState<KazusCase[]>([]);
  const [attempts, setAttempts] = useState<KazusAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [difficultyFilter, setDifficultyFilter] = useState<string>("all");
  const [selectedCase, setSelectedCase] = useState<KazusCase | null>(null);
  const [solution, setSolution] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [latestEval, setLatestEval] = useState<KazusEvaluationOutput | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/kazus");
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Kazuslarni yuklab bo'lmadi.");
        return;
      }
      const list = json.data.cases ?? [];
      setCases(list);
      setAttempts(json.data.attempts ?? []);
      if (list.length > 0 && !selectedCase) {
        setSelectedCase(list[0]);
      }
    } catch {
      setError("Tarmoq xatosi.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/kazus/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId: selectedCase.id,
          solution,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Baholash xatosi", description: json.error?.message });
        return;
      }
      setLatestEval(json.data.evaluation);
      pushToast({
        kind: "success",
        title: `Yechim baholandi: ${json.data.evaluation.totalScore} ball`,
      });
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCases = cases.filter((c) =>
    difficultyFilter === "all" ? true : c.difficulty === difficultyFilter
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kazus Lab — Huquqiy vaziyatlarni yechish"
        description="Amaliy kazuslarni o‘zbek tilida matn shaklida yeching va rubrika mezonlari bo‘yicha manbali tahlil oling."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "Kazus Lab" }]}
      />

      {loading ? <LoadingSkeleton rows={3} /> : null}
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {!loading && !error && cases.length === 0 ? (
        <EmptyState
          title="Kazuslar katalogi bo‘sh"
          description="Administrator admin panel orqali huquqiy kazuslarni qo‘shgandan so‘ng bu yerda ko‘rinadi."
        />
      ) : null}

      {!loading && !error && cases.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <select
              aria-label="Daraja filtri"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
            >
              <option value="all">Barcha darajalar</option>
              <option value="beginner">Boshlang‘ich</option>
              <option value="intermediate">O‘rta</option>
              <option value="advanced">Yuqori</option>
            </select>

            <div className="space-y-2.5">
              {filteredCases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedCase(c);
                    setLatestEval(null);
                    setSolution("");
                  }}
                  className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                    selectedCase?.id === c.id
                      ? "border-[#102A43] bg-[var(--bg-surface)] shadow-xs dark:border-blue-500"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge
                      tone={c.is_demo ? "warning" : "neutral"}
                      label={c.is_demo ? "Namuna" : c.topic}
                    />
                    <span className="text-xs text-[var(--text-secondary)]">{c.difficulty}</span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-[var(--text-primary)]">{c.title}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 lg:col-span-8">
            {selectedCase ? (
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    {selectedCase.title}
                  </h2>
                  <StatusBadge tone="gold" label={selectedCase.topic} />
                </div>
                <div className="rounded-xl bg-[var(--bg-muted)] p-4 text-sm leading-relaxed text-[var(--text-primary)]">
                  {selectedCase.facts}
                </div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Topshiriq: {selectedCase.question_prompt}
                </p>

                <form onSubmit={handleSubmit} className="space-y-3">
                  <label htmlFor="kazus-solution" className="block text-sm font-medium">
                    Huquqiy yechimingiz (kamida 20 belgi)
                  </label>
                  <textarea
                    id="kazus-solution"
                    rows={6}
                    required
                    minLength={20}
                    value={solution}
                    onChange={(e) => setSolution(e.target.value)}
                    placeholder="1. Huquqiy muammo... 2. Tegishli norma... 3. Qo'llash va xulosa..."
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 text-sm"
                  />
                  <Button type="submit" disabled={submitting || solution.trim().length < 20}>
                    {submitting ? "Rubrika bo‘yicha baholanmoqda..." : "Yechimni yuborish"}
                  </Button>
                </form>
              </Card>
            ) : null}

            {latestEval ? (
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    Rubrika bo‘yicha tahlil
                  </h3>
                  <StatusBadge tone="success" label={`Jami: ${latestEval.totalScore} ball`} />
                </div>

                {latestEval.uncertaintyDisclosed && latestEval.uncertaintyNote ? (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100">
                    {latestEval.uncertaintyNote}
                  </div>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  {latestEval.criteriaScores.map((cs) => (
                    <div
                      key={cs.criterion}
                      className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between font-bold text-[var(--text-primary)]">
                        <span>{cs.criterion}</span>
                        <span>
                          {cs.score}/{cs.maxPoints}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[var(--text-secondary)]">{cs.feedback}</p>
                      <p className="mt-1 text-emerald-700 dark:text-emerald-400">
                        <strong>Kuchli tomon:</strong> {cs.strength}
                      </p>
                      <p className="mt-1 text-amber-700 dark:text-amber-400">
                        <strong>Yaxshilash:</strong> {cs.improvement}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="text-sm text-[var(--text-primary)]">{latestEval.overallSummary}</p>
              </Card>
            ) : null}

            {attempts.length > 0 ? (
              <Card>
                <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
                  Oldingi kazus urinishlari
                </h3>
                <div className="space-y-2">
                  {attempts.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[var(--text-primary)]">
                          {a.case_scenarios?.title ?? "Kazus"}
                        </p>
                        <p className="text-[var(--text-secondary)]">{formatUzDateTime(a.created_at)}</p>
                      </div>
                      <StatusBadge tone="gold" label={`${a.total_score}/${a.max_score}`} />
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
