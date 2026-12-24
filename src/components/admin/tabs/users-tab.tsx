"use client";

import React, { useMemo, useState } from "react";
import { Award, ShieldCheck } from "lucide-react";
import { Button, Card, StatusBadge } from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";
import { formatUzDate } from "@/lib/utils";

export function UsersTab({
  users,
  onRefresh,
}: {
  users: Array<Record<string, unknown>>;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [xpTargetId, setXpTargetId] = useState<string | null>(null);
  const [xpDelta, setXpDelta] = useState(50);
  const [xpReason, setXpReason] = useState("Faollik bonusi");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== "all" && u.status !== statusFilter) return false;
      if (!q) return true;
      return `${String(u.full_name)} ${String(u.email)}`.toLowerCase().includes(q);
    });
  }, [users, search, statusFilter]);

  const updateAccess = async (
    userId: string,
    payload: { status?: "active" | "suspended"; role?: "student" | "admin" }
  ) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...payload }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      pushToast({ kind: "error", title: "Amal bajarilmadi", description: json.error?.message });
      return;
    }
    pushToast({ kind: "success", title: "Foydalanuvchi yangilandi" });
    await onRefresh();
  };

  const handleAdjustXp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!xpTargetId) return;
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: xpTargetId, xpDelta: Number(xpDelta), reason: xpReason }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      pushToast({ kind: "error", title: "XP yangilanmadi", description: json.error?.message });
      return;
    }
    pushToast({ kind: "success", title: `XP yangilandi (yangi balans: ${json.data.xpTotal})` });
    setXpTargetId(null);
    await onRefresh();
  };

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold">Foydalanuvchilar ({filtered.length} / {users.length})</h2>
        <div className="flex gap-2">
          <input
            type="search"
            placeholder="Ism yoki email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs"
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs">
            <option value="all">Barchasi</option>
            <option value="active">Faol</option>
            <option value="suspended">Bloklangan</option>
          </select>
        </div>
      </div>

      <div className="space-y-2.5 text-xs">
        {filtered.map((u) => {
          const roles = (u.user_roles ?? []) as Array<{ role: string; status: string }>;
          const isAdmin = roles.some((r) => r.role === "admin" && r.status === "active");
          const isPrimaryAdmin =
            String(u.email ?? "").toLowerCase() === "akmaljaxonkulov00@gmail.com";

          return (
            <div key={String(u.id)} className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-[var(--text-primary)]">{String(u.full_name || "Foydalanuvchi")}</p>
                    <StatusBadge tone={isAdmin ? "gold" : "neutral"} label={isAdmin ? "ADMIN" : "Student"} />
                    {isPrimaryAdmin ? <StatusBadge tone="success" label="Asosiy Admin" /> : null}
                    <StatusBadge tone={u.status === "active" ? "success" : "danger"} label={String(u.status)} />
                  </div>
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    {String(u.email)} • XP: {String(u.xp_total ?? 0)} (Lvl {String(u.level ?? 1)}) • Streak: {String(u.streak_days ?? 0)} kun • Qo‘shilgan: {formatUzDate(String(u.created_at))}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => setXpTargetId(xpTargetId === String(u.id) ? null : String(u.id))}>
                    <Award className="h-3.5 w-3.5" /><span>XP</span>
                  </Button>
                  {!isPrimaryAdmin ? (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void updateAccess(String(u.id), { role: isAdmin ? "student" : "admin" })
                        }
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>{isAdmin ? "Adminlikni olish" : "Admin qilish"}</span>
                      </Button>
                      <Button
                        size="sm"
                        variant={u.status === "active" ? "danger" : "primary"}
                        onClick={() =>
                          void updateAccess(String(u.id), {
                            status: u.status === "active" ? "suspended" : "active",
                          })
                        }
                      >
                        {u.status === "active" ? "Bloklash" : "Faollashtirish"}
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>

              {xpTargetId === String(u.id) ? (
                <form onSubmit={handleAdjustXp} className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-2">
                  <input type="number" required min={-5000} max={5000} value={xpDelta} onChange={(e) => setXpDelta(Number(e.target.value))} className="w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1" />
                  <input type="text" required placeholder="Sabab" value={xpReason} onChange={(e) => setXpReason(e.target.value)} className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1" />
                  <Button type="submit" size="sm">Saqlash</Button>
                </form>
              ) : null}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
