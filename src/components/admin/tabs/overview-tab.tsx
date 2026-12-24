"use client";

import React, { useState } from "react";
import { Activity, CheckCircle2, Database, FileText, Scale, Shield, Sparkles, Timer, Users } from "lucide-react";
import { Button, Card, StatusBadge } from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";
import { formatUzDateTime } from "@/lib/utils";

export interface OverviewPayload {
  counts: {
    users: number;
    suspendedUsers: number;
    admins: number;
    questions: number;
    publishedQuestions: number;
    examConfigs: number;
    testAttempts: number;
    examSessions: number;
    legalDocs: number;
    cases: number;
    caseAttempts: number;
    universities: number;
    uploadedDocs: number;
    aiSessions: number;
    totalXpAwarded: number;
    totalAiTokens: number;
  };
  recentLogs: Array<Record<string, unknown>>;
  system: {
    supabaseConfigured: boolean;
    supabaseAdminConfigured: boolean;
    aiConfigured: boolean;
    aiProvider: string;
    aiFallbackProvider: string;
    aiChatModel: string | null;
    aiFallbackModel: string | null;
    aiMinorComplianceMode: string;
    aiMinorComplianceBlocked: boolean;
    googleOAuthEnabled: boolean;
  };
}

export function OverviewTab({
  overview,
  onNavigate,
}: {
  overview: OverviewPayload;
  onNavigate: (tab: string) => void;
}) {
  const { pushToast } = useToast();
  const [pinging, setPinging] = useState(false);
  const [pingResult, setPingResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleAiPing = async () => {
    setPinging(true);
    setPingResult(null);
    try {
      const res = await fetch("/api/admin/system", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setPingResult({
          ok: false,
          message: json.error?.message ?? "AI provayderi javob bermadi.",
        });
        pushToast({ kind: "error", title: "AI test xatosi", description: json.error?.message });
        return;
      }
      const msg = `${json.data.provider} (${json.data.model}) — ${json.data.latencyMs}ms, ${json.data.usageTokens} token`;
      setPingResult({ ok: true, message: msg });
      pushToast({ kind: "success", title: "AI ishlayapti!", description: msg });
    } catch {
      setPingResult({ ok: false, message: "Tarmoq xatosi" });
    } finally {
      setPinging(false);
    }
  };

  const { counts, system } = overview;

  const statCards = [
    { label: "Foydalanuvchilar", value: counts.users, sub: `${counts.admins} admin • ${counts.suspendedUsers} bloklangan`, icon: Users, tab: "users" },
    { label: "Savollar banki", value: counts.questions, sub: `${counts.publishedQuestions} nashr etilgan`, icon: FileText, tab: "questions" },
    { label: "Test / Imtihon urinishlari", value: `${counts.testAttempts} / ${counts.examSessions}`, sub: `${counts.examConfigs} konfiguratsiya`, icon: Timer, tab: "exams" },
    { label: "Kazuslar / Yechimlar", value: `${counts.cases} / ${counts.caseAttempts}`, sub: "Amaliy topshiriqlar", icon: Scale, tab: "cases" },
    { label: "Qonun hujjatlari", value: counts.legalDocs, sub: "Legal Tracker", icon: Shield, tab: "legal" },
    { label: "OTMlar", value: counts.universities, sub: "Admission Navigator", icon: Database, tab: "universities" },
    { label: "Yuklangan fayllar / AI", value: `${counts.uploadedDocs} / ${counts.aiSessions}`, sub: `${counts.totalAiTokens.toLocaleString()} token`, icon: Sparkles, tab: "system" },
    { label: "Berilgan jami XP", value: counts.totalXpAwarded.toLocaleString(), sub: "Tasdiqlangan balans", icon: Activity, tab: "achievements" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.label}
              type="button"
              onClick={() => onNavigate(s.tab)}
              className="text-left"
            >
              <Card className="h-full transition-colors hover:border-blue-400">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-[var(--text-secondary)]">{s.label}</p>
                  <Icon className="h-4 w-4 text-[var(--text-secondary)]" />
                </div>
                <p className="mt-2 text-2xl font-bold text-[var(--text-primary)]">{s.value}</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{s.sub}</p>
              </Card>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Tizim integratsiyalari holati
            </h2>
            <Button size="sm" variant="outline" disabled={pinging} onClick={() => void handleAiPing()}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>{pinging ? "Tekshirilmoqda..." : "AI ni jonli sinash"}</span>
            </Button>
          </div>

          <div className="grid gap-2.5 text-xs sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3">
              <span>Supabase DB & Auth</span>
              <StatusBadge tone={system.supabaseConfigured ? "success" : "danger"} label={system.supabaseConfigured ? "Ulangan" : "Yo'q"} />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3">
              <span>Service Role Key</span>
              <StatusBadge tone={system.supabaseAdminConfigured ? "success" : "warning"} label={system.supabaseAdminConfigured ? "Faol" : "Yo'q"} />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3">
              <span>Asosiy AI ({system.aiProvider})</span>
              <StatusBadge
                tone={system.aiMinorComplianceBlocked ? "danger" : system.aiConfigured ? "success" : "warning"}
                label={system.aiMinorComplianceBlocked ? "Bloklangan" : system.aiChatModel || "Sozlanmagan"}
              />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3">
              <span>Zaxira AI ({system.aiFallbackProvider})</span>
              <StatusBadge tone={system.aiFallbackProvider !== "none" ? "gold" : "neutral"} label={system.aiFallbackModel || system.aiFallbackProvider} />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3">
              <span>Google OAuth</span>
              <StatusBadge tone={system.googleOAuthEnabled ? "success" : "neutral"} label={system.googleOAuthEnabled ? "Yoqilgan" : "O'chiq"} />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3">
              <span>Compliance rejimi</span>
              <StatusBadge tone="neutral" label={system.aiMinorComplianceMode} />
            </div>
          </div>

          {pingResult ? (
            <div
              className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
                pingResult.ok
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                  : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{pingResult.message}</span>
            </div>
          ) : null}
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)]">So‘nggi admin amallari</h2>
            <Button size="sm" variant="ghost" onClick={() => onNavigate("logs")}>
              Barchasi
            </Button>
          </div>
          {overview.recentLogs.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">Hozircha audit loglar yo‘q.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {overview.recentLogs.map((l) => (
                <div
                  key={String(l.id)}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-2.5"
                >
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">{String(l.action)}</p>
                    <p className="text-[var(--text-secondary)]">{String(l.entity_type)}</p>
                  </div>
                  <span className="text-[var(--text-secondary)]">
                    {formatUzDateTime(String(l.created_at))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
