"use client";

import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Card, StatusBadge } from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";

export function UniversitiesTab({
  universities,
  onRefresh,
}: {
  universities: Array<Record<string, unknown>>;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [city, setCity] = useState("Toshkent");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [programName, setProgramName] = useState("Yurisprudensiya");
  const [studyForm, setStudyForm] = useState<"kunduzgi" | "sirtqi" | "kechki" | "masofaviy">("kunduzgi");
  const [subjects, setSubjects] = useState("Huquqshunoslik, Chet tili");
  const [academicYear, setAcademicYear] = useState("2026-2027");
  const [benefit, setBenefit] = useState("");
  const [sourceName, setSourceName] = useState("Rasmiy manba");
  const [isDemo, setIsDemo] = useState(false);

  // Mavjud OTM ga yo'nalish qo'shish
  const [selectedUniId, setSelectedUniId] = useState("");
  const [addProgName, setAddProgName] = useState("");
  const [addProgBenefit, setAddProgBenefit] = useState("");
  const [addProgSource, setAddProgSource] = useState("BMBA / OTM rasmiy sayti");

  const handleCreateUni = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/universities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        shortName,
        city,
        websiteUrl: websiteUrl || null,
        programName,
        studyForm,
        requiredSubjects: subjects.split(",").map((s) => s.trim()).filter(Boolean),
        academicYear,
        certificateBenefitNote: benefit,
        officialSourceName: sourceName,
        isDemo,
        status: "published",
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      pushToast({ kind: "error", title: "Xatolik", description: json.error?.message });
      return;
    }
    pushToast({ kind: "success", title: "OTM va yo‘nalish saqlandi" });
    setName("");
    setShortName("");
    setBenefit("");
    setWebsiteUrl("");
    await onRefresh();
  };

  const handleAddProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUniId) return;
    const res = await fetch("/api/admin/universities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_program",
        universityId: selectedUniId,
        name: addProgName,
        studyForm: "kunduzgi",
        language: "O'zbek",
        requiredSubjects: ["Huquqshunoslik", "Chet tili"],
        academicYear: "2026-2027",
        certificateBenefitNote: addProgBenefit,
        officialSourceName: addProgSource,
        isDemo: false,
        status: "published",
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      pushToast({ kind: "error", title: "Xatolik", description: json.error?.message });
      return;
    }
    pushToast({ kind: "success", title: "Yangi yo‘nalish qo‘shildi" });
    setAddProgName("");
    setAddProgBenefit("");
    setSelectedUniId("");
    await onRefresh();
  };

  const handleToggleOutdated = async (reqId: string, currentOutdated: boolean) => {
    const res = await fetch("/api/admin/universities", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "requirement",
        id: reqId,
        isOutdated: !currentOutdated,
        isDemo: false,
      }),
    });
    if (res.ok) {
      pushToast({ kind: "success", title: "Holat yangilandi" });
      await onRefresh();
    }
  };

  const handleDeleteUni = async (id: string) => {
    if (!confirm("OTM va uning barcha yo‘nalishlarini o‘chirasizmi?")) return;
    const res = await fetch(`/api/admin/universities?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      pushToast({ kind: "info", title: "OTM o‘chirildi" });
      await onRefresh();
    }
  };

  const handleDeleteProgram = async (programId: string) => {
    if (!confirm("Ushbu yo‘nalishni o‘chirasizmi?")) return;
    const res = await fetch(`/api/admin/universities?programId=${programId}`, { method: "DELETE" });
    if (res.ok) {
      pushToast({ kind: "info", title: "Yo‘nalish o‘chirildi" });
      await onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-base font-bold">Yangi OTM va qabul talabi qo‘shish</h2>
        <form onSubmit={handleCreateUni} className="mt-4 grid gap-3 sm:grid-cols-3">
          <input required placeholder="OTM to‘liq nomi" value={name} onChange={(e) => setName(e.target.value)} className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <input required placeholder="Qisqa nomi (TDYU)" value={shortName} onChange={(e) => setShortName(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <input required placeholder="Shahar" value={city} onChange={(e) => setCity(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <input type="url" placeholder="Sayt (https://tsul.uz)" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <input required placeholder="O‘quv yili" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <input required placeholder="Yo‘nalish" value={programName} onChange={(e) => setProgramName(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <select value={studyForm} onChange={(e) => setStudyForm(e.target.value as "kunduzgi" | "sirtqi" | "kechki" | "masofaviy")} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm">
            <option value="kunduzgi">Kunduzgi</option>
            <option value="sirtqi">Sirtqi</option>
            <option value="kechki">Kechki</option>
            <option value="masofaviy">Masofaviy</option>
          </select>
          <input required placeholder="Fanlar (vergul bilan)" value={subjects} onChange={(e) => setSubjects(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <input required placeholder="Rasmiy manba" value={sourceName} onChange={(e) => setSourceName(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <input required placeholder="Sertifikat imtiyozi izohi" value={benefit} onChange={(e) => setBenefit(e.target.value)} className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={isDemo} onChange={(e) => setIsDemo(e.target.checked)} /><span>Namuna (Demo)</span></label>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Card>

      {selectedUniId ? (
        <Card>
          <h3 className="text-sm font-bold">Mavjud OTMga yangi yo‘nalish qo‘shish</h3>
          <form onSubmit={handleAddProgram} className="mt-3 grid gap-3 sm:grid-cols-3">
            <input required placeholder="Yo‘nalish nomi" value={addProgName} onChange={(e) => setAddProgName(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input required placeholder="Rasmiy manba" value={addProgSource} onChange={(e) => setAddProgSource(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input required placeholder="Sertifikat imtiyozi izohi" value={addProgBenefit} onChange={(e) => setAddProgBenefit(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <div className="sm:col-span-3 flex gap-2">
              <Button type="submit" size="sm">Yo‘nalishni qo‘shish</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedUniId("")}>Bekor</Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card className="space-y-3">
        <h3 className="text-sm font-bold">OTMlar ({universities.length})</h3>
        {universities.map((u) => {
          const progs = (u.university_programs ?? []) as Array<Record<string, unknown>>;
          return (
            <div key={String(u.id)} className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[var(--text-primary)]">{String(u.name)} ({String(u.short_name)})</p>
                  <p className="text-[var(--text-secondary)]">{String(u.city)} • {progs.length} yo‘nalish</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => setSelectedUniId(String(u.id))}>
                    <Plus className="h-3 w-3" /><span>Yo‘nalish</span>
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void handleDeleteUni(String(u.id))} aria-label="O'chirish">
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                </div>
              </div>
              {progs.map((p) => {
                const req = ((p.admission_requirements ?? []) as Array<Record<string, unknown>>)[0];
                return (
                  <div key={String(p.id)} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--bg-muted)] p-2">
                    <span>{String(p.name)} ({String(p.study_form)})</span>
                    <div className="flex items-center gap-1.5">
                      {req ? (
                        <button type="button" onClick={() => void handleToggleOutdated(String(req.id), Boolean(req.is_outdated))}>
                          <StatusBadge
                            tone={req.is_outdated ? "danger" : req.is_demo ? "warning" : "success"}
                            label={req.is_outdated ? "Eskirgan" : req.is_demo ? "Demo (Tasdiqlash)" : "Tekshirilgan"}
                          />
                        </button>
                      ) : null}
                      <button type="button" onClick={() => void handleDeleteProgram(String(p.id))} className="text-rose-600" aria-label="Yo'nalishni o'chirish">×</button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </Card>
    </div>
  );
}
