"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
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
import type { QuestionSnapshot } from "@/services/scoring.service";

interface TestMeta {
  availableQuestionCount: number;
  sections: string[];
  topics: string[];
  mistakeBankCount: number;
  attempts: Array<{
    id: string;
    score_percent: number;
    correct_count: number;
    total_questions: number;
    status: string;
    created_at: string;
    tests?: { title?: string };
  }>;
}

export function SmartTestClient() {
  const { pushToast } = useToast();
  const [meta, setMeta] = useState<TestMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Builder state
  const [section, setSection] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState<"mixed" | "easy" | "medium" | "hard">("mixed");
  const [questionCount, setQuestionCount] = useState(10);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<string>("");
  const [mistakesOnly, setMistakesOnly] = useState(false);
  const [creating, setCreating] = useState(false);

  // Active attempt state
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [attemptStatus, setAttemptStatus] = useState<string>("in_progress");
  const [questions, setQuestions] = useState<QuestionSnapshot[]>([]);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resultSummary, setResultSummary] = useState<{
    score_percent: number;
    correct_count: number;
    wrong_count: number;
    unanswered_count: number;
    topic_breakdown: Record<string, { accuracyPercent: number; correct: number; total: number }>;
  } | null>(null);

  const loadMeta = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/tests");
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Test ma'lumotlarini yuklab bo'lmadi.");
        return;
      }
      setMeta(json.data);
    } catch {
      setError("Server bilan bog'lanib bo'lmadi.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMeta();
  }, []);

  const openAttempt = async (id: string) => {
    const res = await fetch(`/api/tests/${id}`);
    const json = await res.json();
    if (!res.ok || !json.ok) {
      pushToast({ kind: "error", title: "Testni yuklab bo'lmadi", description: json.error?.message });
      return;
    }
    const map: Record<string, string[]> = {};
    for (const a of json.data.answers ?? []) {
      map[a.question_id] = a.selected_option_ids ?? [];
    }
    setAttemptId(id);
    setAttemptStatus(json.data.attempt.status);
    setQuestions(json.data.questions ?? []);
    setAnswers(map);
    setCurrentIndex(0);
    setConfirmSubmit(false);
    if (json.data.attempt.status !== "in_progress") {
      setResultSummary(json.data.attempt);
    } else {
      setResultSummary(null);
    }
  };

  const handleStartTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: section || null,
          topic: topic || null,
          difficulty,
          questionCount: Number(questionCount),
          timeLimitMinutes: timeLimitMinutes ? Number(timeLimitMinutes) : null,
          mistakesOnly,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Test tuzilmadi", description: json.error?.message });
        return;
      }
      await openAttempt(json.data.attemptId);
    } finally {
      setCreating(false);
    }
  };

  const handleSelectOption = async (q: QuestionSnapshot, optId: string) => {
    if (!attemptId || attemptStatus !== "in_progress") return;
    const prev = answers[q.id] ?? [];
    const next =
      q.question_type === "multiple"
        ? prev.includes(optId)
          ? prev.filter((x) => x !== optId)
          : [...prev, optId]
        : [optId];

    setAnswers((curr) => ({ ...curr, [q.id]: next }));
    await fetch(`/api/tests/${attemptId}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questionId: q.id,
        selectedOptionIds: next,
        idempotencyKey: `${attemptId}:${q.id}:${next.join(",")}`,
      }),
    });
  };

  const handleSubmitTest = async () => {
    if (!attemptId) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tests/${attemptId}/submit`, { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Topshirishda xato", description: json.error?.message });
        return;
      }
      pushToast({
        kind: "success",
        title: "Test yakunlandi",
        description: json.data.xpAwarded ? `+${json.data.xpAwarded} XP qo'shildi` : undefined,
      });
      await openAttempt(attemptId);
      await loadMeta();
    } finally {
      setSubmitting(false);
    }
  };

  const currentQ = questions[currentIndex];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Test"
        description="Bo‘lim, mavzu, qiyinlik va shaxsiy xatolar banki bo‘yicha moslashuvchan testlar."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "Smart Test" }]}
        actions={
          attemptId ? (
            <Button variant="outline" size="sm" onClick={() => setAttemptId(null)}>
              Yangi test tuzish
            </Button>
          ) : null
        }
      />

      {loading ? <LoadingSkeleton rows={3} /> : null}
      {error ? <ErrorBanner message={error} onRetry={loadMeta} /> : null}

      {!loading && !error && !attemptId && meta ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Yangi Smart Test tuzish
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Bazadagi mavjud savollar: {meta.availableQuestionCount} ta • Xatolar bankida: {meta.mistakeBankCount} ta
            </p>
            <form onSubmit={handleStartTest} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="st-section" className="block text-sm font-medium">
                    Bo‘lim
                  </label>
                  <select
                    id="st-section"
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  >
                    <option value="">Barcha bo‘limlar</option>
                    {meta.sections.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="st-topic" className="block text-sm font-medium">
                    Mavzu
                  </label>
                  <select
                    id="st-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  >
                    <option value="">Barcha mavzular</option>
                    {meta.topics.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="st-diff" className="block text-sm font-medium">
                    Qiyinlik
                  </label>
                  <select
                    id="st-diff"
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as "mixed" | "easy" | "medium" | "hard")
                    }
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  >
                    <option value="mixed">Aralash</option>
                    <option value="easy">Oson</option>
                    <option value="medium">O‘rta</option>
                    <option value="hard">Murakkab</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="st-count" className="block text-sm font-medium">
                    Savollar soni
                  </label>
                  <input
                    id="st-count"
                    type="number"
                    min={1}
                    max={60}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="st-time" className="block text-sm font-medium">
                    Vaqt limiti (ixtiyoriy, daq.)
                  </label>
                  <input
                    id="st-time"
                    type="number"
                    min={1}
                    max={180}
                    placeholder="Vaqtsiz"
                    value={timeLimitMinutes}
                    onChange={(e) => setTimeLimitMinutes(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={mistakesOnly}
                  onChange={(e) => setMistakesOnly(e.target.checked)}
                />
                <span>Faqat shaxsiy xatolar bankidagi savollardan test tuzish</span>
              </label>

              <Button type="submit" disabled={creating || meta.availableQuestionCount === 0}>
                {creating ? "Tuzilmoqda..." : "Testni boshlash"}
              </Button>
            </form>
          </Card>

          <Card>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              So‘nggi urinishlar
            </h2>
            {meta.attempts.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-secondary)]">
                Hali test urinishlari mavjud emas.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {meta.attempts.map((a) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => void openAttempt(a.id)}
                      className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-left text-sm hover:bg-[var(--bg-muted)]"
                    >
                      <div>
                        <p className="font-medium text-[var(--text-primary)]">
                          {a.tests?.title || "Smart Test"}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {formatUzDate(a.created_at)} • {a.correct_count}/{a.total_questions}
                        </p>
                      </div>
                      <StatusBadge
                        tone={a.status === "in_progress" ? "warning" : "success"}
                        label={a.status === "in_progress" ? "Davom etish" : `${a.score_percent}%`}
                      />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : null}

      {/* Active Test or Result Review */}
      {attemptId && attemptStatus === "in_progress" && currentQ ? (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Savol {currentIndex + 1} / {questions.length} • {currentQ.topic}
              </span>
              <StatusBadge
                tone="neutral"
                label={currentQ.question_type === "multiple" ? "Ko'p javobli" : "Bir javobli"}
              />
            </div>

            <h2 className="mt-4 text-base font-semibold leading-relaxed text-[var(--text-primary)]">
              {currentQ.prompt}
            </h2>

            <div className="mt-4 space-y-2.5">
              {currentQ.options.map((opt) => {
                const selected = (answers[currentQ.id] ?? []).includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void handleSelectOption(currentQ, opt.id)}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left text-sm transition-colors ${
                      selected
                        ? "border-[#102A43] bg-[#102A43]/5 font-medium dark:border-blue-500 dark:bg-blue-950/50"
                        : "border-[var(--border-subtle)] hover:bg-[var(--bg-muted)]"
                    }`}
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] text-xs font-bold uppercase">
                      {opt.id}
                    </span>
                    <span>{opt.text}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                >
                  Oldingi
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentIndex >= questions.length - 1}
                  onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                >
                  Keyingi
                </Button>
              </div>
              {!confirmSubmit ? (
                <Button onClick={() => setConfirmSubmit(true)}>Testni yakunlash</Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button variant="danger" disabled={submitting} onClick={handleSubmitTest}>
                    {submitting ? "Tekshirilmoqda..." : "Tasdiqlash va topshirish"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setConfirmSubmit(false)}>
                    Bekor
                  </Button>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
              Savollar navigatori
            </p>
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
              {questions.map((q, idx) => {
                const answered = (answers[q.id] ?? []).length > 0;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`rounded-lg py-2 font-mono text-xs font-semibold ${
                      idx === currentIndex
                        ? "bg-[#102A43] text-white dark:bg-blue-600"
                        : answered
                          ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      ) : null}

      {attemptId && attemptStatus !== "in_progress" && resultSummary ? (
        <div className="space-y-6">
          <Card>
            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Umumiy ball</p>
                <p className="text-2xl font-bold text-[var(--text-primary)]">
                  {resultSummary.score_percent}%
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-secondary)]">To‘g‘ri</p>
                <p className="text-2xl font-bold text-emerald-600">
                  {resultSummary.correct_count}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Noto‘g‘ri</p>
                <p className="text-2xl font-bold text-rose-600">
                  {resultSummary.wrong_count}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Javobsiz</p>
                <p className="text-2xl font-bold text-[var(--text-secondary)]">
                  {resultSummary.unanswered_count}
                </p>
              </div>
            </div>
          </Card>

          <div className="space-y-3">
            {questions.map((q, idx) => {
              const selected = answers[q.id] ?? [];
              const correctSet = q.correct_option_ids ?? [];
              const isCorrect =
                selected.length > 0 &&
                selected.length === correctSet.length &&
                selected.every((id) => correctSet.includes(id));

              return (
                <Card key={q.id}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {idx + 1}. {q.prompt}
                    </p>
                    {isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
                    )}
                  </div>
                  <div className="mt-3 space-y-1.5 text-xs">
                    {q.options.map((o) => {
                      const isSel = selected.includes(o.id);
                      const isCorr = correctSet.includes(o.id);
                      return (
                        <div
                          key={o.id}
                          className={`rounded-lg px-3 py-2 ${
                            isCorr
                              ? "bg-emerald-50 font-semibold text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                              : isSel
                                ? "bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
                                : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                          }`}
                        >
                          <span className="uppercase">{o.id}.</span> {o.text}
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 rounded-xl bg-[var(--bg-muted)] p-3 text-xs text-[var(--text-secondary)]">
                    <p className="font-semibold text-[var(--text-primary)]">Izoh:</p>
                    <p className="mt-0.5">{q.explanation}</p>
                    <p className="mt-1 opacity-80">
                      Manba: {q.source_name} {q.article_ref ? `• ${q.article_ref}` : ""}
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}

      {!loading && !error && !attemptId && meta && meta.availableQuestionCount === 0 ? (
        <EmptyState
          title="Savollar banki bo‘sh"
          description="Admin panel orqali savollar qo‘shilgandan so‘ng Smart Test ishlaydi."
        />
      ) : null}
    </div>
  );
}
