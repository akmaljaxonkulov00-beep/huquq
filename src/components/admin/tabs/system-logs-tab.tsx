"use client";

import React, { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, Card, StatusBadge } from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";
import { formatUzDateTime } from "@/lib/utils";

export function SystemMonitorTab({
  documents,
  aiSessions,
  onRefresh,
}: {
  documents: Array<Record<string, unknown>>;
  aiSessions: Array<Record<string, unknown>>;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();

  const handleDeleteDoc = async (docId: string) => {
    if (!confirm("Foydalanuvchi materialini o‘chirasizmi?")) return;
    const res = await fetch(`/api/admin/system?docId=${docId}`, { method: "DELETE" });
    if (res.ok) {
      pushToast({ kind: "info", title: "Material o‘chirildi" });
      await onRefresh();
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="space-y-2.5">
        <h2 className="text-base font-bold">Yuklangan materiallar ({documents.length})</h2>
        {documents.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">Hali fayllar yuklanmagan.</p>
        ) : (
          documents.map((d) => {
            const prof = d.profiles as { email?: string } | null;
            return (
              <div key={String(d.id)} className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-2.5 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{String(d.title)}</p>
                  <p className="text-[var(--text-secondary)]">
                    {prof?.email || String(d.user_id)} • {String(d.file_extension).toUpperCase()} • {Math.round(Number(d.file_size_bytes ?? 0) / 1024)} KB
                  </p>
                  {d.parse_error ? <p className="mt-1 text-rose-600">{String(d.parse_error)}</p> : null}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <StatusBadge tone={d.status === "ready" ? "success" : d.status === "failed" ? "danger" : "warning"} label={String(d.status)} />
                  <Button size="sm" variant="ghost" onClick={() => void handleDeleteDoc(String(d.id))} aria-label="O'chirish">
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </Card>

      <Card className="space-y-2.5">
        <h2 className="text-base font-bold">AI Teacher sessiyalari ({aiSessions.length})</h2>
        {aiSessions.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">Hali AI sessiyalari yo‘q.</p>
        ) : (
          aiSessions.map((s) => {
            const prof = s.profiles as { email?: string } | null;
            return (
              <div key={String(s.id)} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-2.5 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{String(s.title)}</p>
                  <p className="text-[var(--text-secondary)]">
                    {prof?.email || String(s.user_id)} • Rejim: {String(s.mode)} • {formatUzDateTime(String(s.updated_at))}
                  </p>
                </div>
                <StatusBadge tone="neutral" label={`${String(s.current_question_index ?? 0)} savol`} />
              </div>
            );
          })
        )}
      </Card>
    </div>
  );
}

export function AuditLogsTab({ logs }: { logs: Array<Record<string, unknown>> }) {
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((l) =>
      `${String(l.action)} ${String(l.entity_type)} ${String(l.admin_user_id)} ${JSON.stringify(l.changes ?? {})}`
        .toLowerCase()
        .includes(q)
    );
  }, [logs, search]);

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold">Admin audit loglar ({filtered.length})</h2>
        <input
          type="search"
          placeholder="Amal yoki jadval bo‘yicha qidirish..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs"
        />
      </div>

      <div className="space-y-2 text-xs">
        {filtered.length === 0 ? (
          <p className="text-[var(--text-secondary)]">Audit loglar topilmadi.</p>
        ) : (
          filtered.map((l) => {
            const id = String(l.id);
            const isOpen = expandedId === id;
            return (
              <div key={id} className="rounded-xl border border-[var(--border-subtle)] p-3">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : id)}
                  className="flex w-full items-center justify-between gap-2 text-left"
                >
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {String(l.action)} • <span className="font-normal text-[var(--text-secondary)]">{String(l.entity_type)}</span>
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      {formatUzDateTime(String(l.created_at))} • Admin: {String(l.admin_user_id)}
                    </p>
                  </div>
                  <StatusBadge tone="neutral" label={isOpen ? "Yopish" : "Tafsilot"} />
                </button>
                {isOpen ? (
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--bg-muted)] p-2.5 text-[11px]">
                    {JSON.stringify(l.changes ?? {}, null, 2)}
                  </pre>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
