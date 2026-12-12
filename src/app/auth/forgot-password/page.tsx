"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button, Card, ErrorBanner } from "@/components/ui/primitives";
import { isSupabaseConfigured } from "@/lib/env";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const supabaseReady = isSupabaseConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setDoneMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error?.message ?? "Xatolik yuz berdi.");
        return;
      }
      setDoneMsg(json.data.message);
    } catch {
      setErrorMsg("Tarmoq xatosi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandMark />
            <span className="text-xl font-bold text-[var(--text-primary)]">HuquqLab</span>
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-[var(--text-primary)]">
            Parolni tiklash
          </h1>
        </div>

        {errorMsg ? <ErrorBanner message={errorMsg} /> : null}
        {doneMsg ? (
          <Card className="border-emerald-300 bg-emerald-50 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100">
            {doneMsg}
          </Card>
        ) : null}

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="forgot-email" className="block text-sm font-medium text-[var(--text-primary)]">
                Ro‘yxatdan o‘tgan email
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm"
              />
            </div>
            <Button type="submit" disabled={loading || !supabaseReady} className="w-full">
              {loading ? "Yuborilmoqda..." : "Tiklash havolasini yuborish"}
            </Button>
          </form>
          <p className="mt-4 text-center text-xs text-[var(--text-secondary)]">
            <Link href="/auth/login" className="text-blue-600 hover:underline dark:text-blue-400">
              Kirish sahifasiga qaytish
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
