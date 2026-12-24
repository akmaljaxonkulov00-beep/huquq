"use client";

import React, { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button, Card, StatusBadge } from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";
import { formatUzDate } from "@/lib/utils";

export function LegalTab({
  documents,
  onRefresh,
}: {
  documents: Array<Record<string, unknown>>;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [title, setTitle] = useState("");
  const [docNumber, setDocNumber] = useState("");
  const [category, setCategory] = useState("Qonun");
  const [sourceName, setSourceName] = useState("Lex.uz");
  const [officialUrl, setOfficialUrl] = useState("");
  const [versionLabel, setVersionLabel] = useState("2026-v1");
  const [summary, setSummary] = useState("");
  const [fullText, setFullText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<"published" | "draft" | "archived">("published");

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/legal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        docNumber: docNumber || null,
        category,
        sourceName,
        officialUrl: officialUrl || null,
        versionLabel,
        summary,
        fullText,
        status: "published",
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      pushToast({ kind: "error", title: "Import xatosi", description: json.error?.message });
      return;
    }
    pushToast({
      kind: "success",
      title: `Import qilindi (${json.data.extractedArticles} modda ajratildi)`,
    });
    setFullText("");
    setSummary("");
    await onRefresh();
  };

  const handleSaveMeta = async (id: string) => {
    const res = await fetch("/api/admin/legal", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, title, docNumber, category, sourceName, officialUrl, status: editStatus }),
    });
    if (res.ok) {
      pushToast({ kind: "success", title: "Hujjat yangilandi" });
      setEditingId(null);
      await onRefresh();
    }
  };

  const handleDeleteDoc = async (id: string) => {
    if (!confirm("Qonun hujjatini barcha versiyalari bilan o‘chirasizmi?")) return;
    const res = await fetch(`/api/admin/legal?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      pushToast({ kind: "info", title: "Hujjat o‘chirildi" });
      await onRefresh();
    }
  };

  const handleDeleteVersion = async (versionId: string) => {
    if (!confirm("Ushbu versiyani o‘chirasizmi?")) return;
    const res = await fetch(`/api/admin/legal?versionId=${versionId}`, { method: "DELETE" });
    if (res.ok) {
      pushToast({ kind: "info", title: "Versiya o‘chirildi" });
      await onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-base font-bold">Qonun hujjati / yangi versiya importi</h2>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Bir xil nomli hujjat qayta yuklansa, avtomatik yangi versiya qo‘shilib moddalar kesimida farq (diff) hisoblanadi.
        </p>
        <form onSubmit={handleImport} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-4">
            <input required placeholder="Hujjat nomi" value={title} onChange={(e) => setTitle(e.target.value)} className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input placeholder="Raqami (masalan O'RQ-837)" value={docNumber} onChange={(e) => setDocNumber(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input required placeholder="Tur (Qonun, Kodeks)" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input required placeholder="Rasmiy manba" value={sourceName} onChange={(e) => setSourceName(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input type="url" placeholder="https://lex.uz/..." value={officialUrl} onChange={(e) => setOfficialUrl(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input required placeholder="Versiya (2026-v1)" value={versionLabel} onChange={(e) => setVersionLabel(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
          <input placeholder="Qisqacha izoh" value={summary} onChange={(e) => setSummary(e.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <textarea required rows={5} placeholder="Moddalar matni (masalan: 1-modda. ...)" value={fullText} onChange={(e) => setFullText(e.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm" />
          <Button type="submit">Import qilish va moddalarni ajratish</Button>
        </form>
      </Card>

      <Card className="space-y-3">
        <h3 className="text-sm font-bold">Mavjud hujjatlar ({documents.length})</h3>
        {documents.map((d) => {
          const versions = (d.legal_document_versions ?? []) as Array<Record<string, unknown>>;
          const changes = (d.legal_changes ?? []) as Array<Record<string, unknown>>;
          return (
            <div key={String(d.id)} className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-[var(--text-primary)]">{String(d.title)}</p>
                  <p className="text-[var(--text-secondary)]">
                    {String(d.category)} • {String(d.source_name)} • Tekshirilgan: {formatUzDate(String(d.last_checked_at ?? ""))} • {changes.length} o‘zgarish
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {d.is_demo ? <StatusBadge tone="warning" label="Demo" /> : null}
                  <StatusBadge tone={d.status === "published" ? "success" : "neutral"} label={String(d.status)} />
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditingId(String(d.id));
                      setTitle(String(d.title));
                      setDocNumber(String(d.doc_number ?? ""));
                      setCategory(String(d.category));
                      setSourceName(String(d.source_name));
                      setOfficialUrl(String(d.official_url ?? ""));
                      setEditStatus((d.status as "published" | "draft" | "archived") ?? "published");
                    }}
                    aria-label="Tahrirlash"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void handleDeleteDoc(String(d.id))} aria-label="O'chirish">
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                </div>
              </div>

              {editingId === String(d.id) ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-2">
                  <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as "published" | "draft" | "archived")} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1">
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                  <Button size="sm" onClick={() => void handleSaveMeta(String(d.id))}>Metama‘lumotni saqlash</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Bekor</Button>
                </div>
              ) : null}

              {versions.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {versions.map((v) => (
                    <span key={String(v.id)} className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-muted)] px-2 py-1">
                      <span>{String(v.version_label)}</span>
                      <button type="button" onClick={() => void handleDeleteVersion(String(v.id))} className="text-rose-600 hover:underline" aria-label="Versiyani o'chirish">×</button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </Card>
    </div>
  );
}
