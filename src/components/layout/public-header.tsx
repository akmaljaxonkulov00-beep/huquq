"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, Moon, Sun, X } from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/primitives";
import { useTheme } from "@/components/providers/theme-provider";

const navItems = [
  { href: "/modules", label: "Modullar" },
  { href: "/about", label: "Platforma haqida" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Aloqa" },
];

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            Huquq<span className="text-[#B8862D] dark:text-[#D6A84F]">Lab</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Asosiy navigatsiya">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Mavzuni almashtirish"
            className="rounded-xl border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
          >
            {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Link href="/auth/login">
            <Button variant="outline" size="sm">
              Kirish
            </Button>
          </Link>
          <Link href="/auth/register">
            <Button variant="primary" size="sm">
              Bepul boshlash
            </Button>
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Menyuni ochish"
          className="rounded-xl border border-[var(--border-subtle)] p-2 md:hidden"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open ? (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
              <Link href="/auth/login" className="flex-1" onClick={() => setOpen(false)}>
                <Button variant="outline" className="w-full">
                  Kirish
                </Button>
              </Link>
              <Link href="/auth/register" className="flex-1" onClick={() => setOpen(false)}>
                <Button variant="primary" className="w-full">
                  Bepul boshlash
                </Button>
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
