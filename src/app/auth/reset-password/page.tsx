"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button, Card, ErrorBanner } from "@/components/ui/primitives";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const client = getSupabaseBrowserClient();
    if (!client) {
      setErrorMsg("Supabase Auth sozlanmagan.");
      return;
    }
    setLoading(true);
    const { error } = await client.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    pushToast({ kind: "success", title: "Parol yangilandi" });
    router.push("/dashboard");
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
            Yangi parol o‘rnatish
          </h1>
        </div>

        {errorMsg ? <ErrorBanner message={errorMsg} /> : null}

        <Card>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div>
              <label htmlFor="new-password" className="block text-sm font-medium text-[var(--text-primary)]">
                Yangi parol (kamida 8 ta belgi)
              </label>
              <input
                id="new-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm"
              />
            </div>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Saqlanmoqda..." : "Parolni saqlash"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
