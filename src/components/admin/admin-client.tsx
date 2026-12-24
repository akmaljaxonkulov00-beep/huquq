"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Award,
  Bell,
  FileText,
  GraduationCap,
  History,
  LayoutDashboard,
  ListChecks,
  RefreshCw,
  Scale,
  Timer,
  Users,
} from "lucide-react";
import {
  Button,
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
} from "@/components/ui/primitives";
import { OverviewTab, type OverviewPayload } from "@/components/admin/tabs/overview-tab";
import { QuestionsTab } from "@/components/admin/tabs/questions-tab";
import { ExamsTab } from "@/components/admin/tabs/exams-tab";
import { LegalTab } from "@/components/admin/tabs/legal-tab";
import { CasesTab } from "@/components/admin/tabs/cases-tab";
import { UniversitiesTab } from "@/components/admin/tabs/universities-tab";
import { UsersTab } from "@/components/admin/tabs/users-tab";
import {
  AchievementsTab,
  NotificationsTab,
} from "@/components/admin/tabs/achievements-notifications-tab";
import {
  AuditLogsTab,
  SystemMonitorTab,
} from "@/components/admin/tabs/system-logs-tab";

type TabId =
  | "overview"
  | "questions"
  | "exams"
  | "legal"
  | "cases"
  | "universities"
  | "users"
  | "achievements"
  | "notifications"
  | "system"
  | "logs";

export function AdminClient() {
  const [tab, setTab] = useState<TabId>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [questions, setQuestions] = useState<Array<Record<string, unknown>>>([]);
  const [examConfigs, setExamConfigs] = useState<Array<Record<string, unknown>>>([]);
  const [examSessions, setExamSessions] = useState<Array<Record<string, unknown>>>([]);
  const [legalDocs, setLegalDocs] = useState<Array<Record<string, unknown>>>([]);
  const [cases, setCases] = useState<Array<Record<string, unknown>>>([]);
  const [caseAttempts, setCaseAttempts] = useState<Array<Record<string, unknown>>>([]);
  const [universities, setUniversities] = useState<Array<Record<string, unknown>>>([]);
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [achievements, setAchievements] = useState<Array<Record<string, unknown>>>([]);
  const [leaderboard, setLeaderboard] = useState<Array<Record<string, unknown>>>([]);
  const [notifications, setNotifications] = useState<Array<Record<string, unknown>>>([]);
  const [systemDocs, setSystemDocs] = useState<Array<Record<string, unknown>>>([]);
  const [aiSessions, setAiSessions] = useState<Array<Record<string, unknown>>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, q, ex, leg, cs, un, us, ach, nt, sys, lg] = await Promise.all([
        fetch("/api/admin/overview").then((r) => r.json()),
        fetch("/api/admin/questions").then((r) => r.json()),
        fetch("/api/admin/exam-configs").then((r) => r.json()),
        fetch("/api/admin/legal").then((r) => r.json()),
        fetch("/api/admin/cases").then((r) => r.json()),
        fetch("/api/admin/universities").then((r) => r.json()),
        fetch("/api/admin/users").then((r) => r.json()),
        fetch("/api/admin/achievements").then((r) => r.json()),
        fetch("/api/admin/notifications").then((r) => r.json()),
        fetch("/api/admin/system").then((r) => r.json()),
        fetch("/api/admin/audit-logs").then((r) => r.json()),
      ]);
      if (!ov.ok) {
        setError(ov.error?.message ?? "Admin ma'lumotlarini yuklab bo'lmadi.");
        return;
      }
      setOverview(ov.data);
      setQuestions(q.data?.questions ?? []);
      setExamConfigs(ex.data?.configs ?? []);
      setExamSessions(ex.data?.recentSessions ?? []);
      setLegalDocs(leg.data?.documents ?? []);
      setCases(cs.data?.cases ?? []);
      setCaseAttempts(cs.data?.recentAttempts ?? []);
      setUniversities(un.data?.universities ?? []);
      setUsers(us.data?.users ?? []);
      setAchievements(ach.data?.achievements ?? []);
      setLeaderboard(ach.data?.leaderboard ?? []);
      setNotifications(nt.data?.notifications ?? []);
      setSystemDocs(sys.data?.documents ?? []);
      setAiSessions(sys.data?.aiSessions ?? []);
      setAuditLogs(lg.data?.logs ?? []);
    } catch {
      setError("Server bilan bog'lanishda xato.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const tabs: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "overview", label: "Umumiy", icon: LayoutDashboard },
    { id: "questions", label: "Savollar", icon: ListChecks },
    { id: "exams", label: "Imtihonlar", icon: Timer },
    { id: "legal", label: "Qonunlar", icon: FileText },
    { id: "cases", label: "Kazuslar", icon: Scale },
    { id: "universities", label: "OTM va qabul", icon: GraduationCap },
    { id: "users", label: "Foydalanuvchilar", icon: Users },
    { id: "achievements", label: "Yutuqlar", icon: Award },
    { id: "notifications", label: "E’lonlar", icon: Bell },
    { id: "system", label: "Fayllar va AI", icon: Activity },
    { id: "logs", label: "Audit log", icon: History },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin boshqaruv paneli"
        description="Barcha kontent, imtihonlar, foydalanuvchilar, rollar, bildirishnomalar, AI va audit loglarni to‘liq boshqaring."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "Admin" }]}
        actions={
          <Button size="sm" variant="outline" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Yangilash</span>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <Button
              key={t.id}
              size="sm"
              variant={tab === t.id ? "primary" : "outline"}
              onClick={() => setTab(t.id)}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </Button>
          );
        })}
      </div>

      {loading ? <LoadingSkeleton rows={4} /> : null}
      {error ? <ErrorBanner message={error} onRetry={loadAll} /> : null}

      {!loading && !error && tab === "overview" && overview ? (
        <OverviewTab overview={overview} onNavigate={(next) => setTab(next as TabId)} />
      ) : null}

      {!loading && !error && tab === "questions" ? (
        <QuestionsTab questions={questions} onRefresh={loadAll} />
      ) : null}

      {!loading && !error && tab === "exams" ? (
        <ExamsTab configs={examConfigs} recentSessions={examSessions} onRefresh={loadAll} />
      ) : null}

      {!loading && !error && tab === "legal" ? (
        <LegalTab documents={legalDocs} onRefresh={loadAll} />
      ) : null}

      {!loading && !error && tab === "cases" ? (
        <CasesTab cases={cases} recentAttempts={caseAttempts} onRefresh={loadAll} />
      ) : null}

      {!loading && !error && tab === "universities" ? (
        <UniversitiesTab universities={universities} onRefresh={loadAll} />
      ) : null}

      {!loading && !error && tab === "users" ? (
        <UsersTab users={users} onRefresh={loadAll} />
      ) : null}

      {!loading && !error && tab === "achievements" ? (
        <AchievementsTab
          achievements={achievements}
          leaderboard={leaderboard}
          onRefresh={loadAll}
        />
      ) : null}

      {!loading && !error && tab === "notifications" ? (
        <NotificationsTab
          notifications={notifications}
          users={users}
          onRefresh={loadAll}
        />
      ) : null}

      {!loading && !error && tab === "system" ? (
        <SystemMonitorTab
          documents={systemDocs}
          aiSessions={aiSessions}
          onRefresh={loadAll}
        />
      ) : null}

      {!loading && !error && tab === "logs" ? (
        <AuditLogsTab logs={auditLogs} />
      ) : null}
    </div>
  );
}
