"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";
import { formatUzDateTime } from "@/lib/utils";

type TabId =
  | "overview"
  | "questions"
  | "exams"
  | "legal"
  | "cases"
  | "universities"
  | "users"
  | "logs";

export function AdminClient() {
  const { pushToast } = useToast();
  const [tab, setTab] = useState<TabId>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [overview, setOverview] = useState<{
    counts: Record<string, number>;
    system: { supabaseConfigured: boolean; aiConfigured: boolean };
  } | null>(null);
  const [questions, setQuestions] = useState<Array<Record<string, unknown>>>([]);
  const [examConfigs, setExamConfigs] = useState<Array<Record<string, unknown>>>([]);
  const [legalDocs, setLegalDocs] = useState<Array<Record<string, unknown>>>([]);
  const [cases, setCases] = useState<Array<Record<string, unknown>>>([]);
  const [universities, setUniversities] = useState<Array<Record<string, unknown>>>([]);
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);

  // Quick creation forms state
  const [qSection, setQSection] = useState("Konstitutsiyaviy huquq");
  const [qTopic, setQTopic] = useState("");
  const [qPrompt, setQPrompt] = useState("");
  const [qOptA, setQOptA] = useState("");
  const [qOptB, setQOptB] = useState("");
  const [qOptC, setQOptC] = useState("");
  const [qOptD, setQOptD] = useState("");
  const [qCorrect, setQCorrect] = useState("a");
  const [qExplanation, setQExplanation] = useState("");
  const [qSource, setQSource] = useState("");

  const [exTitle, setExTitle] = useState("");
  const [exCount, setExCount] = useState(45);
  const [exMins, setExMins] = useState(90);
  const [exVerified, setExVerified] = useState(false);

  const [legTitle, setLegTitle] = useState("");
  const [legSource, setLegSource] = useState("Lex.uz");
  const [legVersion, setLegVersion] = useState("2026-v1");
  const [legText, setLegText] = useState("");

  const [caseTitle, setCaseTitle] = useState("");
  const [caseTopic, setCaseTopic] = useState("Fuqarolik huquqi");
  const [caseFacts, setCaseFacts] = useState("");
  const [casePrompt, setCasePrompt] = useState("");

  const [uniName, setUniName] = useState("");
  const [uniShort, setUniShort] = useState("");
  const [uniCity, setUniCity] = useState("Toshkent");
  const [uniProg, setUniProg] = useState("Yurisprudensiya");
  const [uniBenefit, setUniBenefit] = useState("");
  const [uniSource, setUniSource] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, q, ex, leg, cs, un, us, lg] = await Promise.all([
        fetch("/api/admin/overview").then((r) => r.json()),
        fetch("/api/admin/questions").then((r) => r.json()),
        fetch("/api/admin/exam-configs").then((r) => r.json()),
        fetch("/api/admin/legal").then((r) => r.json()),
        fetch("/api/admin/cases").then((r) => r.json()),
        fetch("/api/admin/universities").then((r) => r.json()),
        fetch("/api/admin/users").then((r) => r.json()),
        fetch("/api/admin/audit-logs").then((r) => r.json()),
      ]);
      if (!ov.ok) {
        setError(ov.error?.message ?? "Admin ma'lumotlarini yuklab bo'lmadi.");
        return;
      }
      setOverview(ov.data);
      setQuestions(q.data?.questions ?? []);
      setExamConfigs(ex.data?.configs ?? []);
      setLegalDocs(leg.data?.documents ?? []);
      setCases(cs.data?.cases ?? []);
      setUniversities(un.data?.universities ?? []);
      setUsers(us.data?.users ?? []);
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

  const submitPost = async (url: string, body: unknown, successTitle: string) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      pushToast({ kind: "error", title: "Xatolik", description: json.error?.message });
      return false;
    }
    pushToast({ kind: "success", title: successTitle });
    await loadAll();
    return true;
  };

  const handleToggleUserStatus = async (userId: string, currentStatus: string) => {
    const nextStatus = currentStatus === "active" ? "suspended" : "active";
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, status: nextStatus }),
    });
    if (res.ok) {
      pushToast({ kind: "success", title: "Foydalanuvchi holati yangilandi" });
      await loadAll();
    }
  };

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: "overview", label: "Umumiy" },
    { id: "questions", label: "Savollar" },
    { id: "exams", label: "Imtihonlar" },
    { id: "legal", label: "Qonunlar" },
    { id: "cases", label: "Kazuslar" },
    { id: "universities", label: "OTM va qabul" },
    { id: "users", label: "Foydalanuvchilar" },
    { id: "logs", label: "Audit loglar" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin boshqaruv paneli"
        description="Kontent, imtihon konfiguratsiyalari, qonunlar importi, foydalanuvchilar va audit loglar boshqaruvi."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "Admin" }]}
      />

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={tab === t.id ? "primary" : "outline"}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {loading ? <LoadingSkeleton rows={3} /> : null}
      {error ? <ErrorBanner message={error} onRetry={loadAll} /> : null}

      {!loading && !error && tab === "overview" && overview ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <p className="text-xs text-[var(--text-secondary)]">Foydalanuvchilar</p>
            <p className="mt-1 text-2xl font-bold">{overview.counts.users}</p>
          </Card>
          <Card>
            <p className="text-xs text-[var(--text-secondary)]">Savollar banki</p>
            <p className="mt-1 text-2xl font-bold">{overview.counts.questions}</p>
          </Card>
          <Card>
            <p className="text-xs text-[var(--text-secondary)]">Test / Imtihon urinishlari</p>
            <p className="mt-1 text-2xl font-bold">
              {overview.counts.testAttempts} / {overview.counts.examSessions}
            </p>
          </Card>
          <Card>
            <p className="text-xs text-[var(--text-secondary)]">Tizim integratsiyalari</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <StatusBadge
                tone={overview.system.supabaseConfigured ? "success" : "danger"}
                label="Supabase"
              />
              <StatusBadge
                tone={overview.system.aiConfigured ? "success" : "warning"}
                label={overview.system.aiConfigured ? "AI tayyor" : "AI sozlanmagan"}
              />
            </div>
          </Card>
        </div>
      ) : null}

      {!loading && !error && tab === "questions" ? (
        <div className="space-y-6">
          <Card>
            <h2 className="text-base font-bold">Yangi savol qo‘shish</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await submitPost(
                  "/api/admin/questions",
                  {
                    section: qSection,
                    topic: qTopic,
                    difficulty: "medium",
                    questionType: "single",
                    prompt: qPrompt,
                    options: [
                      { id: "a", text: qOptA },
                      { id: "b", text: qOptB },
                      { id: "c", text: qOptC },
                      { id: "d", text: qOptD },
                    ],
                    correctOptionIds: [qCorrect],
                    explanation: qExplanation,
                    sourceName: qSource,
                    status: "published",
                  },
                  "Savol saqlandi"
                );
                if (ok) {
                  setQPrompt("");
                  setQOptA("");
                  setQOptB("");
                  setQOptC("");
                  setQOptD("");
                  setQExplanation("");
                }
              }}
              className="mt-4 space-y-3"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <input required placeholder="Bo'lim" value={qSection} onChange={(e) => setQSection(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
                <input required placeholder="Mavzu" value={qTopic} onChange={(e) => setQTopic(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
                <input required placeholder="Manba va modda" value={qSource} onChange={(e) => setQSource(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              </div>
              <textarea required rows={2} placeholder="Savol matni" value={qPrompt} onChange={(e) => setQPrompt(e.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              <div className="grid gap-2 sm:grid-cols-2">
                <input required placeholder="Variant A" value={qOptA} onChange={(e) => setQOptA(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
                <input required placeholder="Variant B" value={qOptB} onChange={(e) => setQOptB(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
                <input required placeholder="Variant C" value={qOptC} onChange={(e) => setQOptC(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
                <input required placeholder="Variant D" value={qOptD} onChange={(e) => setQOptD(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <select value={qCorrect} onChange={(e) => setQCorrect(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm">
                  <option value="a">To‘g‘ri: A</option>
                  <option value="b">To‘g‘ri: B</option>
                  <option value="c">To‘g‘ri: C</option>
                  <option value="d">To‘g‘ri: D</option>
                </select>
                <input required placeholder="Izoh" value={qExplanation} onChange={(e) => setQExplanation(e.target.value)} className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              </div>
              <Button type="submit">Savolni qo‘shish</Button>
            </form>
          </Card>

          <Card>
            <h3 className="mb-3 text-sm font-bold">Savollar banki ({questions.length})</h3>
            <div className="space-y-2 text-xs">
              {questions.slice(0, 20).map((q) => (
                <div key={String(q.id)} className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-2.5">
                  <span className="truncate pr-3 font-medium">{String(q.prompt)}</span>
                  <StatusBadge tone={q.status === "published" ? "success" : "neutral"} label={String(q.status)} />
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {!loading && !error && tab === "exams" ? (
        <div className="space-y-6">
          <Card>
            <h2 className="text-base font-bold">Yangi imtihon konfiguratsiyasi</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await submitPost(
                  "/api/admin/exam-configs",
                  {
                    title: exTitle,
                    examType: exVerified ? "milliy_sertifikat" : "sample",
                    questionCount: Number(exCount),
                    durationMinutes: Number(exMins),
                    passingScorePercent: 60,
                    scoringRules: { correct_points: 1, wrong_points: 0, unanswered_points: 0 },
                    allowedQuestionTypes: ["single", "multiple"],
                    isOfficialVerified: exVerified,
                    isDemo: !exVerified,
                    status: "published",
                  },
                  "Imtihon konfiguratsiyasi yaratildi"
                );
                setExTitle("");
              }}
              className="mt-4 grid gap-3 sm:grid-cols-4 sm:items-end"
            >
              <input required placeholder="Imtihon nomi" value={exTitle} onChange={(e) => setExTitle(e.target.value)} className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              <input type="number" min={1} max={200} value={exCount} onChange={(e) => setExCount(Number(e.target.value))} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              <input type="number" min={1} max={360} value={exMins} onChange={(e) => setExMins(Number(e.target.value))} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              <label className="flex items-center gap-2 text-xs sm:col-span-3">
                <input type="checkbox" checked={exVerified} onChange={(e) => setExVerified(e.target.checked)} />
                <span>Rasmiy tasdiqlangan milliy sertifikat standarti</span>
              </label>
              <Button type="submit">Saqlash</Button>
            </form>
          </Card>

          <Card>
            <h3 className="mb-3 text-sm font-bold">Konfiguratsiyalar ({examConfigs.length})</h3>
            <div className="space-y-2 text-xs">
              {examConfigs.map((c) => (
                <div key={String(c.id)} className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3">
                  <div>
                    <p className="font-semibold">{String(c.title)}</p>
                    <p className="text-[var(--text-secondary)]">
                      {String(c.question_count)} savol • {String(c.duration_minutes)} daqiqa
                    </p>
                  </div>
                  <StatusBadge
                    tone={c.is_official_verified ? "success" : "warning"}
                    label={c.is_official_verified ? "Tasdiqlangan" : "Namuna"}
                  />
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {!loading && !error && tab === "legal" ? (
        <div className="space-y-6">
          <Card>
            <h2 className="text-base font-bold">Qonun hujjati / versiya importi</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await submitPost(
                  "/api/admin/legal",
                  {
                    title: legTitle,
                    category: "Qonun",
                    sourceName: legSource,
                    versionLabel: legVersion,
                    fullText: legText,
                    status: "published",
                  },
                  "Qonun hujjati import qilindi"
                );
                setLegText("");
              }}
              className="mt-4 space-y-3"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <input required placeholder="Hujjat nomi" value={legTitle} onChange={(e) => setLegTitle(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
                <input required placeholder="Rasmiy manba" value={legSource} onChange={(e) => setLegSource(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
                <input required placeholder="Versiya (2026-v1)" value={legVersion} onChange={(e) => setLegVersion(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              </div>
              <textarea required rows={5} placeholder="Moddalar matni (masalan: 1-modda. ...)" value={legText} onChange={(e) => setLegText(e.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm" />
              <Button type="submit">Import qilish va moddalarni ajratish</Button>
            </form>
          </Card>
          <Card>
            <h3 className="mb-2 text-sm font-bold">Mavjud hujjatlar ({legalDocs.length})</h3>
            <div className="space-y-2 text-xs">
              {legalDocs.map((d) => (
                <div key={String(d.id)} className="rounded-xl border border-[var(--border-subtle)] p-2.5">
                  <p className="font-semibold">{String(d.title)}</p>
                  <p className="text-[var(--text-secondary)]">{String(d.source_name)}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {!loading && !error && tab === "cases" ? (
        <div className="space-y-6">
          <Card>
            <h2 className="text-base font-bold">Yangi kazus qo‘shish</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await submitPost(
                  "/api/admin/cases",
                  {
                    title: caseTitle,
                    topic: caseTopic,
                    difficulty: "intermediate",
                    facts: caseFacts,
                    questionPrompt: casePrompt,
                    rubric: [
                      { criterion: "Huquqiy muammoni aniqlash", max_points: 25 },
                      { criterion: "Tegishli normani topish", max_points: 25 },
                      { criterion: "Normani vaziyatga qo'llash", max_points: 25 },
                      { criterion: "Asoslantirish va xulosa", max_points: 25 },
                    ],
                    sourceName: "Admin bazasi",
                    status: "published",
                  },
                  "Kazus qo'shildi"
                );
                setCaseTitle("");
                setCaseFacts("");
                setCasePrompt("");
              }}
              className="mt-4 space-y-3"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <input required placeholder="Kazus sarlavhasi" value={caseTitle} onChange={(e) => setCaseTitle(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
                <input required placeholder="Mavzu" value={caseTopic} onChange={(e) => setCaseTopic(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              </div>
              <textarea required rows={3} placeholder="Vaziyat matni" value={caseFacts} onChange={(e) => setCaseFacts(e.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm" />
              <input required placeholder="Savol/Topshiriq" value={casePrompt} onChange={(e) => setCasePrompt(e.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              <Button type="submit">Kazusni saqlash</Button>
            </form>
          </Card>
          <Card>
            <h3 className="mb-2 text-sm font-bold">Kazuslar ({cases.length})</h3>
            <div className="space-y-2 text-xs">
              {cases.map((c) => (
                <div key={String(c.id)} className="rounded-xl border border-[var(--border-subtle)] p-2.5">
                  <p className="font-semibold">{String(c.title)}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {!loading && !error && tab === "universities" ? (
        <div className="space-y-6">
          <Card>
            <h2 className="text-base font-bold">OTM va qabul talabi qo‘shish</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await submitPost(
                  "/api/admin/universities",
                  {
                    name: uniName,
                    shortName: uniShort,
                    city: uniCity,
                    programName: uniProg,
                    studyForm: "kunduzgi",
                    requiredSubjects: ["Huquqshunoslik", "Ona tili va adabiyot"],
                    academicYear: "2026-2027",
                    certificateBenefitNote: uniBenefit,
                    officialSourceName: uniSource,
                    status: "published",
                  },
                  "OTM ma'lumoti saqlandi"
                );
                setUniName("");
                setUniShort("");
                setUniBenefit("");
              }}
              className="mt-4 grid gap-3 sm:grid-cols-3"
            >
              <input required placeholder="OTM to'liq nomi" value={uniName} onChange={(e) => setUniName(e.target.value)} className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              <input required placeholder="Qisqa nomi (TDYU)" value={uniShort} onChange={(e) => setUniShort(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              <input required placeholder="Shahar" value={uniCity} onChange={(e) => setUniCity(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              <input required placeholder="Yo'nalish" value={uniProg} onChange={(e) => setUniProg(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              <input required placeholder="Rasmiy manba" value={uniSource} onChange={(e) => setUniSource(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              <input required placeholder="Sertifikat imtiyozi izohi" value={uniBenefit} onChange={(e) => setUniBenefit(e.target.value)} className="sm:col-span-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
              <Button type="submit">Saqlash</Button>
            </form>
          </Card>
          <Card>
            <h3 className="mb-2 text-sm font-bold">OTMlar ({universities.length})</h3>
            <div className="space-y-2 text-xs">
              {universities.map((u) => (
                <div key={String(u.id)} className="rounded-xl border border-[var(--border-subtle)] p-2.5">
                  <p className="font-semibold">{String(u.name)}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {!loading && !error && tab === "users" ? (
        <Card>
          <h2 className="mb-3 text-base font-bold">Foydalanuvchilar ({users.length})</h2>
          <div className="space-y-2 text-xs">
            {users.map((u) => (
              <div
                key={String(u.id)}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3"
              >
                <div>
                  <p className="font-semibold">{String(u.full_name)} ({String(u.email)})</p>
                  <p className="text-[var(--text-secondary)]">XP: {String(u.xp_total)} • Holat: {String(u.status)}</p>
                </div>
                <Button
                  size="sm"
                  variant={u.status === "active" ? "danger" : "outline"}
                  onClick={() => void handleToggleUserStatus(String(u.id), String(u.status))}
                >
                  {u.status === "active" ? "Bloklash" : "Faollashtirish"}
                </Button>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {!loading && !error && tab === "logs" ? (
        <Card>
          <h2 className="mb-3 text-base font-bold">Admin audit loglar ({auditLogs.length})</h2>
          <div className="space-y-2 text-xs">
            {auditLogs.map((l) => (
              <div key={String(l.id)} className="rounded-xl border border-[var(--border-subtle)] p-3">
                <p className="font-semibold">
                  {String(l.action)} • {String(l.entity_type)}
                </p>
                <p className="text-[var(--text-secondary)]">
                  {formatUzDateTime(String(l.created_at))} • Admin: {String(l.admin_user_id)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
