"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatUzDate } from "@/lib/utils";

interface UniversityItem {
  id: string;
  name: string;
  short_name: string;
  city: string;
  website_url: string | null;
  description: string;
  is_demo: boolean;
  university_programs?: Array<{
    id: string;
    name: string;
    study_form: string;
    language: string;
    required_subjects: string[];
    admission_requirements?: Array<{
      id: string;
      academic_year: string;
      certificate_benefit_note: string;
      application_deadline: string | null;
      official_source_name: string;
      official_source_url: string | null;
      verified_at: string | null;
      is_outdated: boolean;
      is_demo: boolean;
    }>;
  }>;
}

export function AdmissionsClient() {
  const [universities, setUniversities] = useState<UniversityItem[]>([]);
  const [search, setSearch] = useState("");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admissions");
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "OTM ma'lumotlarini yuklab bo'lmadi.");
        return;
      }
      setUniversities(json.data.universities ?? []);
    } catch {
      setError("Server bilan bog'lanishda xato.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const toggleCompare = (id: string) => {
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-3)
    );
  };

  const filtered = universities.filter((u) =>
    `${u.name} ${u.short_name} ${u.city}`.toLowerCase().includes(search.toLowerCase())
  );

  const compared = universities.filter((u) => savedIds.includes(u.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admission Navigator — OTM va qabul yo‘riqchisi"
        description="OTMlar, yo‘nalishlar, qabul fanlari va sertifikat imtiyozlari faqat rasmiy tekshirilgan manba sanasi bilan ko‘rsatiladi."
        breadcrumbs={[{ label: "Kabinet", href: "/dashboard" }, { label: "OTM yo‘riqchisi" }]}
      />

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Universitet yoki shahar bo'yicha qidirish..."
        className="w-full max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm"
      />

      {loading ? <LoadingSkeleton rows={3} /> : null}
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {!loading && !error && universities.length === 0 ? (
        <EmptyState
          title="OTM ma’lumotlari hali kiritilmagan"
          description="Administrator admin panel orqali universitetlar va rasmiy qabul talablarini qo‘shgandan so‘ng bu yerda ko‘rinadi."
        />
      ) : null}

      {compared.length > 0 ? (
        <Card>
          <h2 className="mb-3 text-base font-bold text-[var(--text-primary)]">
            Taqqoslash ro‘yxati ({compared.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {compared.map((u) => (
              <div key={u.id} className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
                <p className="font-bold text-[var(--text-primary)]">{u.short_name} — {u.name}</p>
                <p className="text-[var(--text-secondary)]">{u.city}</p>
                <p className="mt-2">
                  Yo‘nalishlar: {u.university_programs?.map((p) => p.name).join(", ") || "Yo'q"}
                </p>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {!loading && !error && filtered.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((u) => (
            <Card key={u.id} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    {u.name} ({u.short_name})
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">{u.city}</p>
                </div>
                <Button
                  size="sm"
                  variant={savedIds.includes(u.id) ? "secondary" : "outline"}
                  onClick={() => toggleCompare(u.id)}
                >
                  {savedIds.includes(u.id) ? "Taqqoslashda" : "Taqqoslash"}
                </Button>
              </div>

              {(u.university_programs ?? []).map((p) => {
                const req = p.admission_requirements?.[0];
                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {p.name} ({p.study_form})
                      </span>
                      {req?.is_outdated ? (
                        <StatusBadge tone="danger" label="Eskirgan ma'lumot" />
                      ) : req?.is_demo ? (
                        <StatusBadge tone="warning" label="Namuna" />
                      ) : (
                        <StatusBadge tone="success" label="Tekshirilgan" />
                      )}
                    </div>
                    <p className="mt-1 text-[var(--text-secondary)]">
                      Fanlar: {(p.required_subjects ?? []).join(", ")}
                    </p>
                    {req ? (
                      <div className="mt-2 space-y-1 text-[var(--text-secondary)]">
                        <p>
                          <strong>Sertifikat imtiyozi:</strong> {req.certificate_benefit_note}
                        </p>
                        <p>
                          Manba: {req.official_source_name} • Tekshirilgan:{" "}
                          {formatUzDate(req.verified_at)}
                        </p>
                        {req.official_source_url ? (
                          <a
                            href={req.official_source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
                          >
                            <span>Rasmiy havola</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}
