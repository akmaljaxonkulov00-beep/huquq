import { beforeEach, describe, expect, it } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import { GET as getDashboard } from "@/app/api/dashboard/route";
import { GET as getAdminOverview } from "@/app/api/admin/overview/route";
import { POST as postRegister } from "@/app/api/auth/register/route";
import { resetRateLimitStore } from "@/lib/security/rate-limit";

describe("API integration: health, auth guards, and rate limiting", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("returns operational status and integration booleans from /api/health", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(typeof body.data.integrations.supabaseConfigured).toBe("boolean");
    expect(typeof body.data.integrations.aiConfigured).toBe("boolean");
  });

  it("blocks unauthenticated/unconfigured access to protected dashboard and admin endpoints", async () => {
    const dashRes = await getDashboard(new Request("http://localhost/api/dashboard"));
    expect([401, 503]).toContain(dashRes.status);

    const adminRes = await getAdminOverview(new Request("http://localhost/api/admin/overview"));
    expect([401, 403, 503]).toContain(adminRes.status);
  });

  it("enforces rate limiting on register endpoint", async () => {
    for (let i = 0; i < 10; i += 1) {
      await postRegister(
        new Request("http://localhost/api/auth/register", {
          method: "POST",
          headers: { "x-forwarded-for": "10.0.0.99" },
          body: JSON.stringify({}),
        })
      );
    }
    const blocked = await postRegister(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.99" },
        body: JSON.stringify({}),
      })
    );
    expect(blocked.status).toBe(429);
  });
});
