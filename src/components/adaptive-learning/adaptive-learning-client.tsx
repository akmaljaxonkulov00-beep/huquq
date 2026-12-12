"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, RefreshCw } from "lucide-react";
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

interface TaskItem {
  id: string;
  topic: string;
  task_type: string;
  title: string;
  description: string;
  due_date: string;
  estimated_minutes: number;
  is_completed: boolean;
}

interface PlanItem {
  id: string;
  title: string;
  week_start: string;
  week_end: string;
  rationale: string;
}

export function AdaptiveLearningClient() {
  const { pushToast } = useToast();
  const [plan, setPlan] = useState<PlanItem | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/learning");
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "O'quv rejasini yuklab bo'lmadi.");
        return;
      }
      setPlan(json.data.activePlan);
      setTasks(json.data.tasks ?? []);
    } catch {
      setError("Server bilan bog'lanishda xatolik.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/learning", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Reja tuzilmadi", description: json.error?.message });
        return;
      }
      pushToast({ kind: "success", title: "Yangi haftalik reja tuzildi" });
      await load();
    } finally {
      setGenerating(false);
    }
  };

  const toggleTask = async (task: TaskItem) => {
    const res = await fetch("/api/learning", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId: task.id, isCompleted: !task.is_completed }),
    });
    if (res.ok) {
      await load();
    }
  };

  const completedCount = tasks.filter((t) => t.is_completed).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Adaptive Learning — Shaxsiy tayyorgarlik rejasi"
        description="Faqat haqiqiy test, imtihon va kazus natijalaringizga asoslanib tuziladigan kunlik va haftalik o‘quv rejasi."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "Tayyorgarlik rejasi" }]}
        actions={
          <Button onClick={handleGenerate} disabled={generating}>
            <RefreshCw className="h-4 w-4" />
            <span>{generating ? "Hisoblanmoqda..." : "Natijalar asosida reja tuzish"}</span>
          </Button>
        }
      />

      {loading ? <LoadingSkeleton rows={3} /> : null}
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {!loading && !error && !plan ? (
        <EmptyState
          title="Faol tayyorgarlik rejasi yo‘q"
          description="Yuqoridagi tugma orqali mavjud natijalaringiz asosida shaxsiy reja yarating."
          action={<Button onClick={handleGenerate}>Reja tuzish</Button>}
        />
      ) : null}

      {!loading && !error && plan ? (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">{plan.title}</h2>
              <StatusBadge
                tone="gold"
                label={`${completedCount}/${tasks.length} vazifa bajarildi`}
              />
            </div>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">{plan.rationale}</p>
          </Card>

          <div className="space-y-2.5">
            {tasks.map((t) => (
              <Card key={t.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => void toggleTask(t)}
                    aria-label={t.is_completed ? "Bajarilmagan deb belgilash" : "Bajarilgan deb belgilash"}
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${
                      t.is_completed
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-[var(--border-subtle)] bg-[var(--bg-page)]"
                    }`}
                  >
                    {t.is_completed ? <CheckCircle2 className="h-4 w-4" /> : null}
                  </button>
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        t.is_completed
                          ? "line-through text-[var(--text-secondary)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {t.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{t.description}</p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      Mavzu: {t.topic} • {t.estimated_minutes} daqiqa • Muddat: {formatUzDate(t.due_date)}
                    </p>
                  </div>
                </div>
                <StatusBadge
                  tone={t.is_completed ? "success" : "neutral"}
                  label={t.is_completed ? "Bajarildi" : "Rejada"}
                />
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
