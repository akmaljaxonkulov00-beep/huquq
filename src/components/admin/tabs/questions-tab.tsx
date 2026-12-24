"use client";

import React, { useMemo, useState } from "react";
import { Pencil, Plus, Trash2, Upload } from "lucide-react";
import { Button, Card, StatusBadge } from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";

interface QuestionRow {
  id: string;
  subject: string;
  section: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  question_type: "single" | "multiple";
  prompt: string;
  options: Array<{ id: string; text: string }>;
  correct_option_ids: string[];
  explanation: string;
  source_name: string;
  article_ref: string | null;
  status: "draft" | "published" | "archived";
  is_demo: boolean;
}

const emptyForm = {
  id: "",
  subject: "Huquqshunoslik",
  section: "Konstitutsiyaviy huquq",
  topic: "",
  difficulty: "medium" as "easy" | "medium" | "hard",
  questionType: "single" as "single" | "multiple",
  prompt: "",
  optA: "",
  optB: "",
  optC: "",
  optD: "",
  correctIds: ["a"] as string[],
  explanation: "",
  sourceName: "",
  articleRef: "",
  status: "published" as "draft" | "published" | "archived",
  isDemo: false,
};

export function QuestionsTab({
  questions,
  onRefresh,
}: {
  questions: Array<Record<string, unknown>>;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const rows = questions as unknown as QuestionRow[];

  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [diffFilter, setDiffFilter] = useState("all");
  const [showBulk, setShowBulk] = useState(false);
  const [bulkJson, setBulkJson] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (diffFilter !== "all" && r.difficulty !== diffFilter) return false;
      if (!q) return true;
      return `${r.prompt} ${r.section} ${r.topic} ${r.source_name}`.toLowerCase().includes(q);
    });
  }, [rows, search, statusFilter, diffFilter]);

  const toggleCorrect = (id: string) => {
    if (form.questionType === "single") {
      setForm({ ...form, correctIds: [id] });
    } else {
      const exists = form.correctIds.includes(id);
      const next = exists ? form.correctIds.filter((x) => x !== id) : [...form.correctIds, id];
      setForm({ ...form, correctIds: next.length ? next : [id] });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...(form.id ? { id: form.id } : {}),
        subject: form.subject,
        section: form.section,
        topic: form.topic,
        difficulty: form.difficulty,
        questionType: form.questionType,
        prompt: form.prompt,
        options: [
          { id: "a", text: form.optA },
          { id: "b", text: form.optB },
          { id: "c", text: form.optC },
          { id: "d", text: form.optD },
        ],
        correctOptionIds: form.correctIds,
        explanation: form.explanation,
        sourceName: form.sourceName,
        articleRef: form.articleRef || null,
        status: form.status,
        isDemo: form.isDemo,
      };
      const res = await fetch("/api/admin/questions", {
        method: form.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Saqlanmadi", description: json.error?.message });
        return;
      }
      pushToast({ kind: "success", title: form.id ? "Savol yangilandi" : "Savol qo‘shildi" });
      setForm(emptyForm);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (q: QuestionRow) => {
    const getOpt = (id: string) => q.options.find((o) => o.id === id)?.text ?? "";
    setForm({
      id: q.id,
      subject: q.subject || "Huquqshunoslik",
      section: q.section || "",
      topic: q.topic || "",
      difficulty: q.difficulty,
      questionType: q.question_type,
      prompt: q.prompt,
      optA: getOpt("a"),
      optB: getOpt("b"),
      optC: getOpt("c"),
      optD: getOpt("d"),
      correctIds: q.correct_option_ids?.length ? q.correct_option_ids : ["a"],
      explanation: q.explanation || "",
      sourceName: q.source_name || "",
      articleRef: q.article_ref || "",
      status: q.status,
      isDemo: Boolean(q.is_demo),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStatusToggle = async (q: QuestionRow) => {
    const next = q.status === "published" ? "draft" : "published";
    const res = await fetch("/api/admin/questions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: q.id, status: next }),
    });
    if (res.ok) {
      pushToast({ kind: "success", title: `Holat: ${next}` });
      await onRefresh();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Savolni o‘chirishni tasdiqlaysizmi?")) return;
    const res = await fetch(`/api/admin/questions?id=${id}`, { method: "DELETE" });
    const json = await res.json();
    if (res.ok && json.ok) {
      pushToast({
        kind: "info",
        title: json.data.archived ? "Savol arxivlandi" : "Savol o‘chirildi",
        description: json.data.message,
      });
      await onRefresh();
    } else {
      pushToast({ kind: "error", title: "O‘chirilmadi", description: json.error?.message });
    }
  };

  const handleBulkImport = async () => {
    try {
      const parsed = JSON.parse(bulkJson);
      const list = Array.isArray(parsed) ? parsed : parsed.questions;
      const res = await fetch("/api/admin/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions: list }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Import xatosi", description: json.error?.message });
        return;
      }
      pushToast({ kind: "success", title: `${json.data.importedCount} ta savol import qilindi` });
      setBulkJson("");
      setShowBulk(false);
      await onRefresh();
    } catch {
      pushToast({ kind: "error", title: "JSON format noto‘g‘ri" });
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">
            {form.id ? "Savolni tahrirlash" : "Yangi savol qo‘shish"}
          </h2>
          <div className="flex gap-2">
            {form.id ? (
              <Button size="sm" variant="ghost" onClick={() => setForm(emptyForm)}>
                Bekor qilish
              </Button>
            ) : null}
            <Button size="sm" variant="outline" onClick={() => setShowBulk(!showBulk)}>
              <Upload className="h-3.5 w-3.5" />
              <span>JSON import</span>
            </Button>
          </div>
        </div>

        {showBulk ? (
          <div className="mt-4 space-y-2 rounded-xl border border-dashed border-[var(--border-subtle)] p-3">
            <p className="text-xs text-[var(--text-secondary)]">
              Savollar massivini JSON ko‘rinishida joylang (AdminQuestionSchema formatida, 1–200 ta).
            </p>
            <textarea
              rows={5}
              value={bulkJson}
              onChange={(e) => setBulkJson(e.target.value)}
              placeholder='[{"section":"Konstitutsiyaviy huquq","topic":"...","difficulty":"easy","questionType":"single","prompt":"...","options":[{"id":"a","text":"..."},{"id":"b","text":"..."}],"correctOptionIds":["a"],"explanation":"...","sourceName":"..."}]'
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2.5 font-mono text-xs"
            />
            <Button size="sm" onClick={() => void handleBulkImport()}>
              Import qilish
            </Button>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-4">
            <input required placeholder="Bo‘lim" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input required placeholder="Mavzu" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as "easy" | "medium" | "hard" })} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm">
              <option value="easy">Oson</option>
              <option value="medium">O‘rta</option>
              <option value="hard">Qiyin</option>
            </select>
            <select value={form.questionType} onChange={(e) => setForm({ ...form, questionType: e.target.value as "single" | "multiple", correctIds: ["a"] })} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm">
              <option value="single">Bitta to‘g‘ri javob</option>
              <option value="multiple">Bir nechta javob</option>
            </select>
          </div>
          <textarea required rows={2} placeholder="Savol matni" value={form.prompt} onChange={(e) => setForm({ ...form, prompt: e.target.value })} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <div className="grid gap-2 sm:grid-cols-2">
            {(["a", "b", "c", "d"] as const).map((key) => {
              const field = key === "a" ? "optA" : key === "b" ? "optB" : key === "c" ? "optC" : "optD";
              return (
                <div key={key} className="flex items-center gap-2">
                  <input
                    type={form.questionType === "single" ? "radio" : "checkbox"}
                    name="correctOpt"
                    checked={form.correctIds.includes(key)}
                    onChange={() => toggleCorrect(key)}
                    title={`To'g'ri javob: ${key.toUpperCase()}`}
                  />
                  <input
                    required
                    placeholder={`Variant ${key.toUpperCase()}`}
                    value={form[field]}
                    onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                    className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                </div>
              );
            })}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input required placeholder="Izoh" value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input required placeholder="Manba" value={form.sourceName} onChange={(e) => setForm({ ...form, sourceName: e.target.value })} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input placeholder="Modda (ixtiyoriy)" value={form.articleRef} onChange={(e) => setForm({ ...form, articleRef: e.target.value })} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-xs">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as "draft" | "published" | "archived" })} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={form.isDemo} onChange={(e) => setForm({ ...form, isDemo: e.target.checked })} />
                <span>Namuna (Demo)</span>
              </label>
            </div>
            <Button type="submit" disabled={saving}>
              <Plus className="h-4 w-4" />
              <span>{saving ? "Saqlanmoqda..." : form.id ? "Yangilash" : "Savolni qo‘shish"}</span>
            </Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold">Savollar banki ({filtered.length} / {rows.length})</h3>
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              placeholder="Qidirish..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs"
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs">
              <option value="all">Barcha holatlar</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
            <select value={diffFilter} onChange={(e) => setDiffFilter(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs">
              <option value="all">Barcha daraja</option>
              <option value="easy">Oson</option>
              <option value="medium">O‘rta</option>
              <option value="hard">Qiyin</option>
            </select>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          {filtered.map((q) => (
            <div
              key={q.id}
              className="flex flex-col gap-2 rounded-xl border border-[var(--border-subtle)] p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-semibold text-[var(--text-primary)]">{q.prompt}</p>
                <p className="text-[var(--text-secondary)]">
                  {q.section} • {q.topic} • {q.difficulty} • {q.question_type}
                  {q.article_ref ? ` • ${q.article_ref}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {q.is_demo ? <StatusBadge tone="warning" label="Demo" /> : null}
                <button type="button" onClick={() => void handleStatusToggle(q)}>
                  <StatusBadge
                    tone={q.status === "published" ? "success" : q.status === "draft" ? "warning" : "neutral"}
                    label={q.status}
                  />
                </button>
                <Button size="sm" variant="ghost" onClick={() => handleEdit(q)} aria-label="Tahrirlash">
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void handleDelete(q.id)} aria-label="O'chirish">
                  <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
