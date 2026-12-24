"use client";

import React, { useState } from "react";
import { Bell, Eye, EyeOff, Trash2 } from "lucide-react";
import { Button, Card, StatusBadge } from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";
import { formatUzDateTime } from "@/lib/utils";

export function AchievementsTab({
  achievements,
  leaderboard,
  onRefresh,
}: {
  achievements: Array<Record<string, unknown>>;
  leaderboard: Array<Record<string, unknown>>;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [xpReward, setXpReward] = useState(100);
  const [criteriaType, setCriteriaType] = useState("test_completed");
  const [criteriaCount, setCriteriaCount] = useState(3);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/achievements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        title,
        description,
        xpReward: Number(xpReward),
        criteria:
          criteriaType === "high_score"
            ? { type: criteriaType, min_percent: Number(criteriaCount) }
            : { type: criteriaType, count: Number(criteriaCount) },
        status: "active",
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      pushToast({ kind: "error", title: "Xatolik", description: json.error?.message });
      return;
    }
    pushToast({ kind: "success", title: "Yutuq yaratildi" });
    setCode("");
    setTitle("");
    setDescription("");
    await onRefresh();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Yutuqni o‘chirasizmi?")) return;
    const res = await fetch(`/api/admin/achievements?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      pushToast({ kind: "info", title: "Yutuq o‘chirildi" });
      await onRefresh();
    }
  };

  const toggleLeaderboard = async (id: string, isVisible: boolean) => {
    const res = await fetch("/api/admin/achievements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "leaderboard", id, isVisible: !isVisible }),
    });
    if (res.ok) {
      pushToast({ kind: "success", title: "Reyting ko‘rinishi yangilandi" });
      await onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-base font-bold">Yangi yutuq (achievement) yaratish</h2>
        <form onSubmit={handleCreate} className="mt-4 grid gap-3 sm:grid-cols-3">
          <input required placeholder="Kod (masalan: ten_tests)" value={code} onChange={(e) => setCode(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <input required placeholder="Sarlavha" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <input type="number" min={0} max={5000} value={xpReward} onChange={(e) => setXpReward(Number(e.target.value))} placeholder="XP mukofot" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <input required placeholder="Tavsif" value={description} onChange={(e) => setDescription(e.target.value)} className="sm:col-span-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <select value={criteriaType} onChange={(e) => setCriteriaType(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm">
            <option value="test_completed">Testlar soni</option>
            <option value="exam_completed">Imtihonlar soni</option>
            <option value="kazus_completed">Kazuslar soni</option>
            <option value="revision_count">Takrorlashlar soni</option>
            <option value="high_score">Yuqori natija (%)</option>
          </select>
          <input type="number" min={1} max={1000} value={criteriaCount} onChange={(e) => setCriteriaCount(Number(e.target.value))} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <Button type="submit">Saqlash</Button>
        </form>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-2">
          <h3 className="text-sm font-bold">Yutuqlar ({achievements.length})</h3>
          {achievements.map((a) => (
            <div key={String(a.id)} className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-2.5 text-xs">
              <div>
                <p className="font-semibold">{String(a.title)} (+{String(a.xp_reward)} XP)</p>
                <p className="text-[var(--text-secondary)]">{String(a.code)} • {String(a.description)}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => void handleDelete(String(a.id))} aria-label="O'chirish">
                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
              </Button>
            </div>
          ))}
        </Card>

        <Card className="space-y-2">
          <h3 className="text-sm font-bold">Haftalik reyting moderatsiyasi ({leaderboard.length})</h3>
          {leaderboard.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">Hozircha reyting yozuvlari yo‘q.</p>
          ) : (
            leaderboard.map((row) => (
              <div key={String(row.id)} className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-2.5 text-xs">
                <span><strong>{String(row.display_name)}</strong> — {String(row.weekly_xp)} XP</span>
                <div className="flex items-center gap-2">
                  <StatusBadge tone={row.is_visible ? "success" : "neutral"} label={row.is_visible ? "Ochiq" : "Yashirin"} />
                  <Button size="sm" variant="ghost" onClick={() => void toggleLeaderboard(String(row.id), Boolean(row.is_visible))}>
                    {row.is_visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </Button>
                </div>
              </div>
            ))
          )}
        </Card>
      </div>
    </div>
  );
}

export function NotificationsTab({
  notifications,
  users,
  onRefresh,
}: {
  notifications: Array<Record<string, unknown>>;
  users: Array<Record<string, unknown>>;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [broadcast, setBroadcast] = useState(true);
  const [userId, setUserId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<"system" | "study" | "legal" | "exam" | "achievement">("system");
  const [actionUrl, setActionUrl] = useState("");
  const [sending, setSending] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          broadcast,
          userId: broadcast ? null : userId || null,
          title,
          body,
          category,
          actionUrl: actionUrl || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        pushToast({ kind: "error", title: "Yuborilmadi", description: json.error?.message });
        return;
      }
      pushToast({ kind: "success", title: `${json.data.sentCount} ta foydalanuvchiga yuborildi` });
      setTitle("");
      setBody("");
      setActionUrl("");
      await onRefresh();
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/admin/notifications?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      pushToast({ kind: "info", title: "Bildirishnoma o‘chirildi" });
      await onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-base font-bold">Bildirishnoma / e’lon yuborish</h2>
        <form onSubmit={handleSend} className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={broadcast} onChange={(e) => setBroadcast(e.target.checked)} />
              <span>Barcha faol foydalanuvchilarga yuborish</span>
            </label>
            {!broadcast ? (
              <select required value={userId} onChange={(e) => setUserId(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5">
                <option value="">Foydalanuvchini tanlang</option>
                {users.map((u) => (
                  <option key={String(u.id)} value={String(u.id)}>{String(u.full_name)} ({String(u.email)})</option>
                ))}
              </select>
            ) : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input required placeholder="Sarlavha" value={title} onChange={(e) => setTitle(e.target.value)} className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <select value={category} onChange={(e) => setCategory(e.target.value as "system" | "study" | "legal" | "exam" | "achievement")} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm">
              <option value="system">Tizim</option>
              <option value="exam">Imtihon</option>
              <option value="legal">Qonunchilik</option>
              <option value="study">O‘qish</option>
              <option value="achievement">Yutuq</option>
            </select>
          </div>
          <textarea required rows={3} placeholder="Xabar matni" value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input placeholder="Havola (ixtiyoriy, masalan: /exam-simulator)" value={actionUrl} onChange={(e) => setActionUrl(e.target.value)} className="w-full max-w-sm rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <Button type="submit" disabled={sending}>
              <Bell className="h-4 w-4" />
              <span>{sending ? "Yuborilmoqda..." : "Yuborish"}</span>
            </Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-2">
        <h3 className="text-sm font-bold">Yuborilgan bildirishnomalar ({notifications.length})</h3>
        {notifications.map((n) => {
          const prof = n.profiles as { full_name?: string; email?: string } | null;
          return (
            <div key={String(n.id)} className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-2.5 text-xs">
              <div>
                <p className="font-semibold text-[var(--text-primary)]">{String(n.title)}</p>
                <p className="text-[var(--text-secondary)]">{String(n.body)}</p>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  Qabul qiluvchi: {prof?.email || String(n.user_id)} • {formatUzDateTime(String(n.created_at))}
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => void handleDelete(String(n.id))} aria-label="O'chirish">
                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
              </Button>
            </div>
          );
        })}
      </Card>
    </div>
  );
}
