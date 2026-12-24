"use client";

import React, { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button, Card, StatusBadge } from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";
import { formatUzDateTime } from "@/lib/utils";

export function CasesTab({
  cases,
  recentAttempts,
  onRefresh,
}: {
  cases: Array<Record<string, unknown>>;
  recentAttempts: Array<Record<string, unknown>>;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [id, setId] = useState("");
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("Fuqarolik huquqi");
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  const [facts, setFacts] = useState("");
  const [questionPrompt, setQuestionPrompt] = useState("");
  const [verifiedArticles, setVerifiedArticles] = useState("");
  const [referenceSolution, setReferenceSolution] = useState("");
  const [sourceName, setSourceName] = useState("Admin bazasi");
  const [status, setStatus] = useState<"published" | "draft" | "archived">("published");
  const [isDemo, setIsDemo] = useState(false);

  const reset = () => {
    setId("");
    setTitle("");
    setFacts("");
    setQuestionPrompt("");
    setVerifiedArticles("");
    setReferenceSolution("");
    setStatus("published");
    setIsDemo(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/cases", {
      method: id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(id ? { id } : {}),
        title,
        topic,
        difficulty,
        facts,
        questionPrompt,
        rubric: [
          { criterion: "Huquqiy muammoni aniqlash", max_points: 25 },
          { criterion: "Tegishli normani topish", max_points: 25 },
          { criterion: "Normani vaziyatga qo'llash", max_points: 25 },
          { criterion: "Asoslantirish va xulosa", max_points: 25 },
        ],
        verifiedArticles: verifiedArticles
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        referenceSolution,
        sourceName,
        isDemo,
        status,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      pushToast({ kind: "error", title: "Xatolik", description: json.error?.message });
      return;
    }
    pushToast({ kind: "success", title: id ? "Kazus yangilandi" : "Kazus qo‘shildi" });
    reset();
    await onRefresh();
  };

  const handleEdit = (c: Record<string, unknown>) => {
    setId(String(c.id));
    setTitle(String(c.title ?? ""));
    setTopic(String(c.topic ?? ""));
    setDifficulty((c.difficulty as "beginner" | "intermediate" | "advanced") ?? "intermediate");
    setFacts(String(c.facts ?? ""));
    setQuestionPrompt(String(c.question_prompt ?? ""));
    setVerifiedArticles(
      Array.isArray(c.verified_articles) ? (c.verified_articles as string[]).join(", ") : ""
    );
    setReferenceSolution(String(c.reference_solution ?? ""));
    setSourceName(String(c.source_name ?? "Admin bazasi"));
    setStatus((c.status as "published" | "draft" | "archived") ?? "published");
    setIsDemo(Boolean(c.is_demo));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (caseId: string) => {
    if (!confirm("Kazusni o‘chirasizmi?")) return;
    const res = await fetch(`/api/admin/cases?id=${caseId}`, { method: "DELETE" });
    if (res.ok) {
      pushToast({ kind: "info", title: "Kazus o‘chirildi" });
      await onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">{id ? "Kazusni tahrirlash" : "Yangi kazus qo‘shish"}</h2>
          {id ? <Button size="sm" variant="ghost" onClick={reset}>Bekor qilish</Button> : null}
        </div>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <input required placeholder="Kazus sarlavhasi" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input required placeholder="Mavzu" value={topic} onChange={(e) => setTopic(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as "beginner" | "intermediate" | "advanced")} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm">
              <option value="beginner">Boshlang‘ich</option>
              <option value="intermediate">O‘rta</option>
              <option value="advanced">Yuqori</option>
            </select>
          </div>
          <textarea required rows={3} placeholder="Vaziyat (faktlar) matni" value={facts} onChange={(e) => setFacts(e.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm" />
          <input required placeholder="Savol / Topshiriq" value={questionPrompt} onChange={(e) => setQuestionPrompt(e.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <div className="grid gap-3 sm:grid-cols-2">
            <input placeholder="Tasdiqlangan moddalar (vergul bilan: 11-modda, 13-modda)" value={verifiedArticles} onChange={(e) => setVerifiedArticles(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input required placeholder="Manba" value={sourceName} onChange={(e) => setSourceName(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
          <textarea rows={2} placeholder="Namuna yechim (ixtiyoriy)" value={referenceSolution} onChange={(e) => setReferenceSolution(e.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-xs">
              <select value={status} onChange={(e) => setStatus(e.target.value as "published" | "draft" | "archived")} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={isDemo} onChange={(e) => setIsDemo(e.target.checked)} /><span>Demo</span></label>
            </div>
            <Button type="submit">{id ? "Yangilash" : "Kazusni saqlash"}</Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-2.5">
        <h3 className="text-sm font-bold">Kazuslar ({cases.length})</h3>
        {cases.map((c) => (
          <div key={String(c.id)} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
            <div>
              <p className="font-semibold text-[var(--text-primary)]">{String(c.title)}</p>
              <p className="text-[var(--text-secondary)]">{String(c.topic)} • {String(c.difficulty)}</p>
            </div>
            <div className="flex items-center gap-1.5">
              {c.is_demo ? <StatusBadge tone="warning" label="Demo" /> : null}
              <StatusBadge tone={c.status === "published" ? "success" : "neutral"} label={String(c.status)} />
              <Button size="sm" variant="ghost" onClick={() => handleEdit(c)} aria-label="Tahrirlash"><Pencil className="h-3.5 w-3.5" /></Button>
              <Button size="sm" variant="ghost" onClick={() => void handleDelete(String(c.id))} aria-label="O'chirish"><Trash2 className="h-3.5 w-3.5 text-rose-600" /></Button>
            </div>
          </div>
        ))}
      </Card>

      {recentAttempts.length > 0 ? (
        <Card className="space-y-2">
          <h3 className="text-sm font-bold">So‘nggi kazus urinishlari ({recentAttempts.length})</h3>
          {recentAttempts.map((a) => {
            const prof = a.profiles as { full_name?: string; email?: string } | null;
            const cs = a.case_scenarios as { title?: string } | null;
            return (
              <div key={String(a.id)} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-2.5 text-xs">
                <div>
                  <p className="font-semibold">{cs?.title || "Kazus"} — {prof?.full_name || prof?.email || String(a.user_id)}</p>
                  <p className="text-[var(--text-secondary)]">{formatUzDateTime(String(a.created_at))}</p>
                </div>
                <StatusBadge tone="gold" label={`${String(a.total_score)}/${String(a.max_score)} ball`} />
              </div>
            );
          })}
        </Card>
      ) : null}
    </div>
  );
}
