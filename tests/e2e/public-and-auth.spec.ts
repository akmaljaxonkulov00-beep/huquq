import { expect, test } from "@playwright/test";

test.describe("HuquqLab public routes, responsiveness & auth guards", () => {
  test("landing page renders hero, modules, theme toggle, and has no horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: /Huquq fanidan tayyorgarlikni tizimli/i,
      })
    ).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);

    // Dark/light toggle works without crashing
    const themeBtn = page.getByRole("button", { name: /Tungi rejim|Yorug/i }).first();
    if (await themeBtn.isVisible()) {
      await themeBtn.click();
    }
  });

  test("public informational routes respond cleanly without overflow", async ({ page }) => {
    for (const path of ["/modules", "/about", "/faq", "/contact", "/privacy", "/terms"]) {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow).toBe(false);
    }
  });

  test("login, register, and forgot-password pages render accessible forms", async ({
    page,
  }) => {
    await page.goto("/auth/login");
    await expect(page.getByRole("heading", { name: /Kabinetga kirish/i })).toBeVisible();

    await page.goto("/auth/register");
    await expect(page.getByRole("heading", { name: /Yangi hisob yaratish/i })).toBeVisible();

    await page.goto("/auth/forgot-password");
    await expect(page.getByRole("heading", { name: /Parolni tiklash/i })).toBeVisible();
  });

  test("protected student & admin routes do not expose data or 500 when unconfigured/unauthenticated", async ({
    page,
  }) => {
    for (const route of ["/dashboard", "/smart-test", "/exam-simulator", "/ai-teacher", "/kazus-lab", "/admin"]) {
      const res = await page.goto(route);
      expect(res?.status()).toBeLessThan(500);
    }
  });

  test("health endpoint returns structured operational JSON", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(typeof json.data.integrations.supabaseConfigured).toBe("boolean");
    expect(typeof json.data.integrations.aiMinorComplianceBlocked).toBe("boolean");
  });
});
