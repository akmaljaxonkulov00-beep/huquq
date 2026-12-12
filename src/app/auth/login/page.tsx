"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button, Card, ErrorBanner } from "@/components/ui/primitives";
import { useToast } from "@/components/providers/toast-provider";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const env = getPublicEnv();
  const supabaseReady = isSupabaseConfigured();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("error");
    if (err) setErrorMsg(err);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error?.message ?? "Kirishda xatolik yuz berdi.");
        return;
      }
      pushToast({ kind: "success", title: "Xush kelibsiz!" });
      router.push("/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("Server bilan bog'lanishda xatolik yuz berdi.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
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

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandMark />
            <span className="text-xl font-bold text-[var(--text-primary)]">HuquqLab</span>
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-[var(--text-primary)]">
            Kabinetga kirish
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Tayyorgarlik rejangiz va natijalaringizni davom ettiring
          </p>
        </div>

        {!supabaseReady ? (
          <ErrorBanner
            title="Supabase Auth hali sozlanmagan"
            message="Kirish va ro'yxatdan o'tish ishlashi uchun .env.local faylida NEXT_PUBLIC_SUPABASE_URL va NEXT_PUBLIC_SUPABASE_ANON_KEY qiymatlarini kiriting."
          />
        ) : null}

        {errorMsg ? <ErrorBanner title="Kirish xatosi" message={errorMsg} /> : null}

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-[var(--text-primary)]">
                Email manzili
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="abituriyent@example.uz"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-sm font-medium text-[var(--text-primary)]">
                  Parol
                </label>
                <Link href="/auth/forgot-password" className="text-xs text-blue-600 hover:underline dark:text-blue-400">
                  Parolni unutdingizmi?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </div>

            <Button type="submit" disabled={loading || !supabaseReady} className="w-full">
              {loading ? "Kirilmoqda..." : "Kirish"}
            </Button>
          </form>

          {env.googleOAuthEnabled && supabaseReady ? (
            <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
              <Button variant="outline" className="w-full" onClick={handleGoogleLogin}>
                Google orqali kirish
              </Button>
            </div>
          ) : null}

          <p className="mt-5 text-center text-sm text-[var(--text-secondary)]">
            Hisobingiz yo‘qmi?{" "}
            <Link href="/auth/register" className="font-semibold text-blue-600 hover:underline dark:text-blue-400">
              Ro‘yxatdan o‘tish
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
