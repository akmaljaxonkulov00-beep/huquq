"use client";

import React, { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button, Card, StatusBadge } from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";
import { formatUzDateTime } from "@/lib/utils";

export function ExamsTab({
  configs,
  recentSessions,
  onRefresh,
}: {
  configs: Array<Record<string, unknown>>;
  recentSessions: Array<Record<string, unknown>>;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [id, setId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [count, setCount] = useState(45);
  const [mins, setMins] = useState(90);
  const [passPct, setPassPct] = useState(60);
  const [correctPts, setCorrectPts] = useState(1);
  const [wrongPts, setWrongPts] = useState(0);
  const [maxAttempts, setMaxAttempts] = useState("");
  const [verified, setVerified] = useState(false);
  const [hideAnswers, setHideAnswers] = useState(true);
  const [status, setStatus] = useState<"published" | "draft" | "archived">("published");

  const reset = () => {
    setId("");
    setTitle("");
    setDescription("");
    setCount(45);
    setMins(90);
    setPassPct(60);
    setCorrectPts(1);
    setWrongPts(0);
    setMaxAttempts("");
    setVerified(false);
    setHideAnswers(true);
    setStatus("published");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/exam-configs", {
      method: id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(id ? { id } : {}),
        title,
        description,
        examType: verified ? "milliy_sertifikat" : "sample",
        questionCount: Number(count),
        durationMinutes: Number(mins),
        passingScorePercent: Number(passPct),
        scoringRules: {
          correct_points: Number(correctPts),
          wrong_points: Number(wrongPts),
          unanswered_points: 0,
        },
        allowedQuestionTypes: ["single", "multiple"],
        maxAttemptsPerUser: maxAttempts ? Number(maxAttempts) : null,
        hideAnswersUntilSubmit: hideAnswers,
        isOfficialVerified: verified,
        isDemo: !verified,
        status,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      pushToast({ kind: "error", title: "Xatolik", description: json.error?.message });
      return;
    }
    pushToast({ kind: "success", title: id ? "Konfiguratsiya yangilandi" : "Imtihon yaratildi" });
    reset();
    await onRefresh();
  };

  const handleEdit = (c: Record<string, unknown>) => {
    const rules = (c.scoring_rules ?? {}) as Record<string, number>;
    setId(String(c.id));
    setTitle(String(c.title ?? ""));
    setDescription(String(c.description ?? ""));
    setCount(Number(c.question_count ?? 45));
    setMins(Number(c.duration_minutes ?? 90));
    setPassPct(Number(c.passing_score_percent ?? 60));
    setCorrectPts(Number(rules.correct_points ?? 1));
    setWrongPts(Number(rules.wrong_points ?? 0));
    setMaxAttempts(c.max_attempts_per_user ? String(c.max_attempts_per_user) : "");
    setVerified(Boolean(c.is_official_verified));
    setHideAnswers(Boolean(c.hide_answers_until_submit ?? true));
    setStatus((c.status as "published" | "draft" | "archived") ?? "published");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (cfgId: string) => {
    if (!confirm("Ushbu imtihon konfiguratsiyasini o‘chirasizmi?")) return;
    const res = await fetch(`/api/admin/exam-configs?id=${cfgId}`, { method: "DELETE" });
    const json = await res.json();
    if (res.ok && json.ok) {
      pushToast({
        kind: "info",
        title: json.data.archived ? "Imtihon arxivlandi" : "Imtihon o‘chirildi",
        description: json.data.message,
      });
      await onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">
            {id ? "Imtihon konfiguratsiyasini tahrirlash" : "Yangi imtihon konfiguratsiyasi"}
          </h2>
          {id ? (
            <Button size="sm" variant="ghost" onClick={reset}>Bekor qilish</Button>
          ) : null}
        </div>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input required placeholder="Imtihon nomi" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input placeholder="Tavsif" value={description} onChange={(e) => setDescription(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3 sm:grid-cols-5">
            <label className="text-xs">Savollar soni<input type="number" min={1} max={200} value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" /></label>
            <label className="text-xs">Davomiyligi (daq.)<input type="number" min={1} max={360} value={mins} onChange={(e) => setMins(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" /></label>
            <label className="text-xs">O‘tish bali (%)<input type="number" min={0} max={100} value={passPct} onChange={(e) => setPassPct(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" /></label>
            <label className="text-xs">To‘g‘ri ball / xato<div className="mt-1 flex gap-1"><input type="number" step="0.1" value={correctPts} onChange={(e) => setCorrectPts(Number(e.target.value))} className="w-1/2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-2 text-sm" /><input type="number" step="0.1" value={wrongPts} onChange={(e) => setWrongPts(Number(e.target.value))} className="w-1/2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-2 text-sm" /></div></label>
            <label className="text-xs">Max urinish (ixtiyoriy)<input type="number" min={1} placeholder="Cheksiz" value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" /></label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} /><span>Rasmiy tasdiqlangan standart</span></label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={hideAnswers} onChange={(e) => setHideAnswers(e.target.checked)} /><span>Javoblarni yashirish</span></label>
              <select value={status} onChange={(e) => setStatus(e.target.value as "published" | "draft" | "archived")} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <Button type="submit">{id ? "Yangilash" : "Saqlash"}</Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-2.5">
        <h3 className="text-sm font-bold">Konfiguratsiyalar ({configs.length})</h3>
        {configs.map((c) => (
          <div key={String(c.id)} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
            <div>
              <p className="font-semibold text-[var(--text-primary)]">{String(c.title)}</p>
              <p className="text-[var(--text-secondary)]">
                {String(c.question_count)} savol • {String(c.duration_minutes)} daq • O‘tish: {String(c.passing_score_percent)}%
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <StatusBadge tone={c.is_official_verified ? "success" : "warning"} label={c.is_official_verified ? "Tasdiqlangan" : "Namuna"} />
              <StatusBadge tone={c.status === "published" ? "success" : "neutral"} label={String(c.status)} />
              <Button size="sm" variant="ghost" onClick={() => handleEdit(c)} aria-label="Tahrirlash"><Pencil className="h-3.5 w-3.5" /></Button>
              <Button size="sm" variant="ghost" onClick={() => void handleDelete(String(c.id))} aria-label="O'chirish"><Trash2 className="h-3.5 w-3.5 text-rose-600" /></Button>
            </div>
          </div>
        ))}
      </Card>

      {recentSessions.length > 0 ? (
        <Card className="space-y-2">
          <h3 className="text-sm font-bold">So‘nggi imtihon sessiyalari ({recentSessions.length})</h3>
          {recentSessions.map((s) => {
            const prof = s.profiles as { full_name?: string; email?: string } | null;
            return (
              <div key={String(s.id)} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-2.5 text-xs">
                <div>
                  <p className="font-semibold">{prof?.full_name || prof?.email || String(s.user_id)}</p>
                  <p className="text-[var(--text-secondary)]">{formatUzDateTime(String(s.created_at))} • {String(s.correct_count)}/{String(s.total_questions)}</p>
                </div>
                <StatusBadge tone={s.status === "in_progress" ? "warning" : "gold"} label={`${String(s.score_percent)}% (${String(s.status)})`} />
              </div>
            );
          })}
        </Card>
      ) : null}
    </div>
  );
}
