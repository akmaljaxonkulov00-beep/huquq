"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button, Card, ErrorBanner } from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const env = getPublicEnv();
  const supabaseReady = isSupabaseConfigured();

  const handleGoogleRegister = async () => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const origin =
      typeof window !== "undefined" ? window.location.origin : env.appUrl;
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${origin}/api/auth/callback` },
    });
    if (error) {
      setErrorMsg(error.message);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error?.message ?? "Ro'yxatdan o'tishda xatolik.");
        return;
      }

      if (json.data?.emailConfirmationRequired) {
        setSuccessMsg(json.data.message);
        pushToast({
          kind: "info",
          title: "Email tasdiqlash yuborildi",
          description: "Pochtangizdagi havola orqali hisobni faollashtiring.",
        });
      } else {
        pushToast({ kind: "success", title: "Hisob yaratildi!" });
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setErrorMsg("Server bilan bog'lanishda xatolik yuz berdi.");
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
            Yangi hisob yaratish
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Shaxsiy AI o‘qituvchi, testlar va bilim xaritasidan foydalanishni boshlang
          </p>
        </div>

        {!supabaseReady ? (
          <ErrorBanner
            title="Supabase Auth hali sozlanmagan"
            message="Ro'yxatdan o'tish uchun .env.local faylida Supabase kalitlarini kiriting."
          />
        ) : null}

        {errorMsg ? <ErrorBanner title="Xatolik" message={errorMsg} /> : null}

        {successMsg ? (
          <Card className="border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100">
            <p className="text-sm font-semibold">Tasdiqlash xabari yuborildi</p>
            <p className="mt-1 text-xs">{successMsg}</p>
          </Card>
        ) : null}

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="reg-name" className="block text-sm font-medium text-[var(--text-primary)]">
                Ism va familiya
              </label>
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Azizbek Karimov"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-[var(--text-primary)]">
                Email manzili
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="abituriyent@example.uz"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-[var(--text-primary)]">
                Parol (kamida 8 ta belgi)
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kamida 8 ta belgi"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </div>

            <Button type="submit" disabled={loading || !supabaseReady} className="w-full">
              {loading ? "Yaratilmoqda..." : "Ro‘yxatdan o‘tish"}
            </Button>
          </form>

          {env.googleOAuthEnabled && supabaseReady ? (
            <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
              <Button variant="outline" className="w-full" onClick={handleGoogleRegister}>
                Google orqali ro‘yxatdan o‘tish
              </Button>
            </div>
          ) : null}

          <p className="mt-5 text-center text-sm text-[var(--text-secondary)]">
            Allaqachon hisobingiz bormi?{" "}
            <Link href="/auth/login" className="font-semibold text-blue-600 hover:underline dark:text-blue-400">
              Kirish
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
