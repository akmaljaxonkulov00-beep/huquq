"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Flag, Timer } from "lucide-react";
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
import { formatDurationSeconds, formatUzDateTime } from "@/lib/utils";
import type { QuestionSnapshot } from "@/services/scoring.service";

interface ExamConfig {
  id: string;
  title: string;
  description: string;
  question_count: number;
  duration_minutes: number;
  passing_score_percent: number;
  is_official_verified: boolean;
  is_demo: boolean;
}

interface ExamSessionSummary {
  id: string;
  status: string;
  started_at: string;
  deadline_at: string;
  submitted_at?: string;
  submission_reason?: string;
  total_questions: number;
  correct_count: number;
  wrong_count: number;
  unanswered_count: number;
  raw_score: number;
  score_percent: number;
  topic_breakdown?: Record<string, { total: number; correct: number; accuracyPercent: number }>;
  config_snapshot?: { title?: string; passing_score_percent?: number };
}

export function ExamSimulatorClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSessionId = searchParams.get("sessionId");
  const { pushToast } = useToast();

  const [configs, setConfigs] = useState<ExamConfig[]>([]);
  const [history, setHistory] = useState<ExamSessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);

  // Active or reviewed exam session
  const [activeSession, setActiveSession] = useState<ExamSessionSummary | null>(null);
  const [questions, setQuestions] = useState<QuestionSnapshot[]>([]);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [filterFlaggedOnly, setFilterFlaggedOnly] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cfgRes, histRes] = await Promise.all([
        fetch("/api/exams/configs"),
        fetch("/api/exams/sessions"),
      ]);
      const cfgJson = await cfgRes.json();
      const histJson = await histRes.json();
      if (!cfgRes.ok || !cfgJson.ok) {
        setError(cfgJson.error?.message ?? "Imtihon konfiguratsiyalarini yuklab bo'lmadi.");
        return;
      }
      setConfigs(cfgJson.data.configs ?? []);
      setHistory(histJson.data?.sessions ?? []);
    } catch {
      setError("Server bilan bog'lanishda xatolik.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSession = useCallback(
    async (sessionId: string) => {
      const res = await fetch(`/api/exams/sessions/${sessionId}`);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({
          kind: "error",
          title: "Imtihon sessiyasini yuklab bo'lmadi",
          description: json.error?.message,
        });
        return;
      }

      const ansMap: Record<string, string[]> = {};
      const flagMap: Record<string, boolean> = {};
      for (const a of json.data.answers ?? []) {
        ansMap[a.question_id] = a.selected_option_ids ?? [];
        flagMap[a.question_id] = Boolean(a.is_flagged);
      }

      setActiveSession(json.data.session);
      setQuestions(json.data.questions ?? []);
      setAnswers(ansMap);
      setFlagged(flagMap);
      setRemainingSeconds(Number(json.data.remainingSeconds ?? 0));
      setCurrentIndex(0);
      setConfirmSubmit(false);
    },
    [pushToast]
  );

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (urlSessionId) {
      void loadSession(urlSessionId);
    } else {
      setActiveSession(null);
    }
  }, [urlSessionId, loadSession]);

  const handleSubmitExam = useCallback(async () => {
    if (!activeSession || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/exams/sessions/${activeSession.id}/submit`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Topshirishda xato", description: json.error?.message });
        return;
      }
      pushToast({ kind: "success", title: "Imtihon yakunlandi" });
      await loadSession(activeSession.id);
      await loadOverview();
    } finally {
      setSubmitting(false);
    }
  }, [activeSession, submitting, pushToast, loadSession, loadOverview]);

  // Server deadline asosidagi taymer + avtomatik topshirish
  useEffect(() => {
    if (!activeSession || activeSession.status !== "in_progress") return;

    const interval = setInterval(() => {
      const deadlineMs = Date.parse(activeSession.deadline_at);
      const secs = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setRemainingSeconds(secs);
      if (secs === 0) {
        clearInterval(interval);
        void handleSubmitExam();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeSession, handleSubmitExam]);

  const handleStartExam = async (configId: string) => {
    setStartingId(configId);
    try {
      const res = await fetch("/api/exams/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ configId }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Imtihonni boshlab bo'lmadi", description: json.error?.message });
        return;
      }
      router.push(`/exam-simulator?sessionId=${json.data.sessionId}`);
    } finally {
      setStartingId(null);
    }
  };

  const handleSelectOption = async (q: QuestionSnapshot, optId: string) => {
    if (!activeSession || activeSession.status !== "in_progress") return;
    const prev = answers[q.id] ?? [];
    const next =
      q.question_type === "multiple"
        ? prev.includes(optId)
          ? prev.filter((x) => x !== optId)
          : [...prev, optId]
        : [optId];

    setAnswers((curr) => ({ ...curr, [q.id]: next }));
    const res = await fetch(`/api/exams/sessions/${activeSession.id}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questionId: q.id,
        selectedOptionIds: next,
        idempotencyKey: `${activeSession.id}:${q.id}:${next.join(",")}:${Date.now()}`,
      }),
    });
    if (res.status === 409) {
      await loadSession(activeSession.id);
    }
  };

  const handleToggleFlag = async (qId: string) => {
    if (!activeSession || activeSession.status !== "in_progress") return;
    const nextFlag = !flagged[qId];
    setFlagged((curr) => ({ ...curr, [qId]: nextFlag }));
    await fetch(`/api/exams/sessions/${activeSession.id}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questionId: qId,
        isFlagged: nextFlag,
        idempotencyKey: `flag:${activeSession.id}:${qId}:${nextFlag}:${Date.now()}`,
      }),
    });
  };

  const visibleIndices = useMemo(() => {
    return questions
      .map((q, idx) => ({ q, idx }))
      .filter(({ q }) => (!filterFlaggedOnly ? true : Boolean(flagged[q.id])));
  }, [questions, filterFlaggedOnly, flagged]);

  const unansweredCount = useMemo(() => {
    return questions.filter((q) => (answers[q.id] ?? []).length === 0).length;
  }, [questions, answers]);

  const currentQ = questions[currentIndex];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Simulator"
        description="Server vaqtiga asoslangan, sahifa yangilanganda ham tiklanadigan imtihon simulyatori."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "Exam Simulator" }]}
        actions={
          activeSession ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/exam-simulator")}
            >
              Imtihonlar ro‘yxatiga qaytish
            </Button>
          ) : null
        }
      />

      {loading && !activeSession ? <LoadingSkeleton rows={3} /> : null}
      {error ? <ErrorBanner message={error} onRetry={loadOverview} /> : null}

      {!loading && !error && !activeSession ? (
        <div className="space-y-6">
          {configs.length === 0 ? (
            <EmptyState
              title="Imtihon konfiguratsiyasi topilmadi"
              description="Administrator admin paneldan imtihon konfiguratsiyasini qo‘shishi kerak."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {configs.map((cfg) => (
                <Card key={cfg.id} className="flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge
                        tone={cfg.is_official_verified ? "success" : "warning"}
                        label={
                          cfg.is_official_verified
                            ? "Rasmiy tasdiqlangan format"
                            : "Namuna konfiguratsiya (rasmiy standart emas)"
                        }
                      />
                      <span className="font-mono text-xs text-[var(--text-secondary)]">
                        {cfg.question_count} savol • {cfg.duration_minutes} daqiqa
                      </span>
                    </div>
                    <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
                      {cfg.title}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                      {cfg.description}
                    </p>
                    <p className="mt-2 text-xs text-[var(--text-secondary)]">
                      O‘tish chegarasi: {cfg.passing_score_percent}% • Javoblar topshirilgach ko‘rsatiladi
                    </p>
                  </div>
                  <Button
                    disabled={startingId === cfg.id}
                    onClick={() => void handleStartExam(cfg.id)}
                  >
                    {startingId === cfg.id ? "Boshlanmoqda..." : "Imtihonni boshlash"}
                  </Button>
                </Card>
              ))}
            </div>
          )}

          <Card>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Oldingi imtihon urinishlari
            </h2>
            {history.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-secondary)]">
                Hali imtihon urinishlari mavjud emas.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {history.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => router.push(`/exam-simulator?sessionId=${h.id}`)}
                    className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-left text-sm hover:bg-[var(--bg-muted)]"
                  >
                    <div>
                      <p className="font-medium text-[var(--text-primary)]">
                        {h.config_snapshot?.title ?? "Imtihon sessiyasi"}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {formatUzDateTime(h.started_at)} • {h.correct_count}/{h.total_questions} to‘g‘ri
                      </p>
                    </div>
                    <StatusBadge
                      tone={h.status === "in_progress" ? "warning" : "gold"}
                      label={
                        h.status === "in_progress" ? "Davom etish" : `${h.score_percent}%`
                      }
                    />
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {/* Active Exam UI */}
      {activeSession && activeSession.status === "in_progress" && currentQ ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <Card className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Timer
                  className={`h-5 w-5 ${
                    remainingSeconds <= 300 ? "text-rose-600" : "text-[#102A43] dark:text-blue-400"
                  }`}
                />
                <span
                  className={`font-mono text-lg font-bold ${
                    remainingSeconds <= 300 ? "text-rose-600" : "text-[var(--text-primary)]"
                  }`}
                >
                  {formatDurationSeconds(remainingSeconds)}
                </span>
                {remainingSeconds <= 300 ? (
                  <StatusBadge tone="danger" label="5 daqiqadan kam qoldi" />
                ) : null}
              </div>

              <Button
                variant={flagged[currentQ.id] ? "secondary" : "outline"}
                size="sm"
                onClick={() => void handleToggleFlag(currentQ.id)}
              >
                <Flag className="h-4 w-4" />
                <span>{flagged[currentQ.id] ? "Belgilangan" : "Keyinroq ko‘rish"}</span>
              </Button>
            </Card>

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
                  <Button onClick={() => setConfirmSubmit(true)}>Imtihonni yakunlash</Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 dark:border-amber-800 dark:bg-amber-950/50">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-amber-900 dark:text-amber-200">
                      <AlertTriangle className="h-4 w-4" />
                      Javobsiz savollar: {unansweredCount} ta
                    </span>
                    <Button variant="danger" size="sm" disabled={submitting} onClick={handleSubmitExam}>
                      {submitting ? "Saqlanmoqda..." : "Tasdiqlash"}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setConfirmSubmit(false)}>
                      Bekor
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          </div>

          <div className="lg:col-span-4">
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Savollar navigatori
                </h3>
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={filterFlaggedOnly}
                    onChange={(e) => setFilterFlaggedOnly(e.target.checked)}
                  />
                  <span>Belgilanganlar</span>
                </label>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {visibleIndices.map(({ q, idx }) => {
                  const isAns = (answers[q.id] ?? []).length > 0;
                  const isFlg = Boolean(flagged[q.id]);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`relative rounded-lg py-2 font-mono text-xs font-semibold ${
                        idx === currentIndex
                          ? "bg-[#102A43] text-white dark:bg-blue-600"
                          : isFlg
                            ? "border border-[#D6A84F] bg-[#D6A84F]/20 text-[var(--text-primary)]"
                            : isAns
                              ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 space-y-1 text-xs text-[var(--text-secondary)]">
                <p>Yashil: javob berilgan • Kulrang: javobsiz • Oltin hoshiya: belgilangan</p>
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {/* Completed Exam Result */}
      {activeSession && activeSession.status !== "in_progress" ? (
        <div className="space-y-6">
          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Imtihon natijasi
              </h2>
              <StatusBadge
                tone={activeSession.submission_reason === "auto_timeout" ? "warning" : "success"}
                label={
                  activeSession.submission_reason === "auto_timeout"
                    ? "Vaqt tugagani sababli avtomatik topshirildi"
                    : "Qo'lda topshirildi"
                }
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Umumiy natija</p>
                <p className="text-2xl font-bold">{activeSession.score_percent}%</p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-secondary)]">To‘g‘ri</p>
                <p className="text-2xl font-bold text-emerald-600">{activeSession.correct_count}</p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Noto‘g‘ri</p>
                <p className="text-2xl font-bold text-rose-600">{activeSession.wrong_count}</p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Javobsiz</p>
                <p className="text-2xl font-bold text-[var(--text-secondary)]">
                  {activeSession.unanswered_count}
                </p>
              </div>
            </div>
          </Card>

          <div className="space-y-3">
            {questions.map((q, idx) => {
              const selected = answers[q.id] ?? [];
              const correctSet = q.correct_option_ids ?? [];
              return (
                <Card key={q.id}>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {idx + 1}. {q.prompt}
                  </p>
                  <div className="mt-2 space-y-1 text-xs">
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
                  <p className="mt-2 text-xs text-[var(--text-secondary)]">
                    <strong>Izoh:</strong> {q.explanation} ({q.source_name})
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
