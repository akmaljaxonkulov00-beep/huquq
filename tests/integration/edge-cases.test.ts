import { beforeEach, describe, expect, it, vi } from "vitest";
import { finalizeExamSession } from "@/services/exam-finalize.service";
import { extractDocumentPages } from "@/services/document.service";
import { resetRateLimitStore } from "@/lib/security/rate-limit";

const mockAuthUser = vi.fn();
const mockSupabaseServer = vi.fn();

vi.mock("@/lib/auth/session", () => ({
  getAuthenticatedContext: () => mockAuthUser(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => mockSupabaseServer(),
  createSupabaseAdminClient: () => null,
}));

function makeMaybeSingleChain(row: unknown) {
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.eq = () => chain;
  chain.order = () => chain;
  chain.limit = () => chain;
  chain.gte = () => Promise.resolve({ data: [] });
  chain.maybeSingle = () => Promise.resolve({ data: row });
  chain.single = () => Promise.resolve({ data: row });
  return chain;
}

describe("Integration edge cases: double submit, IDOR, AI awaiting_answer, empty documents", () => {
  beforeEach(() => {
    resetRateLimitStore();
    vi.clearAllMocks();
  });

  it("prevents double submit on already finalized/immutable exam session", async () => {
    const fakeSupabase = {
      from: vi.fn(),
    };

    const res = await finalizeExamSession(
      fakeSupabase as never,
      {
        id: "11111111-1111-4111-8111-111111111111",
        user_id: "22222222-2222-4222-8222-222222222222",
        config_snapshot: {},
        questions_snapshot: [],
        status: "submitted",
        is_immutable: true,
      },
      "manual"
    );

    expect(res.alreadyFinalized).toBe(true);
    expect(fakeSupabase.from).not.toHaveBeenCalled();
  });

  it("blocks IDOR when student A requests student B's exam session", async () => {
    const { GET: getExamSession } = await import("@/app/api/exams/sessions/[id]/route");

    mockAuthUser.mockResolvedValue({
      status: "authenticated",
      user: {
        userId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        email: "student-a@example.uz",
        fullName: "Student A",
        role: "student",
        status: "active",
      },
    });

    mockSupabaseServer.mockResolvedValue({
      from: () =>
        makeMaybeSingleChain({
          id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          user_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
          status: "in_progress",
        }),
    });

    const res = await getExamSession(
      new Request("http://localhost/api/exams/sessions/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"),
      { params: Promise.resolve({ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }) }
    );

    expect(res.status).toBe(404);
  });

  it("blocks AI Teacher next_question when awaiting_answer is true", async () => {
    const { POST: postAIMessage } = await import(
      "@/app/api/ai-teacher/sessions/[id]/messages/route"
    );

    const studentId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const sessionId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

    mockAuthUser.mockResolvedValue({
      status: "authenticated",
      user: {
        userId: studentId,
        email: "student-a@example.uz",
        fullName: "Student A",
        role: "student",
        status: "active",
      },
    });

    mockSupabaseServer.mockResolvedValue({
      from: (table: string) => {
        if (table === "ai_sessions") {
          return makeMaybeSingleChain({
            id: sessionId,
            user_id: studentId,
            document_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
            awaiting_answer: true,
            mode: "lesson",
          });
        }
        return makeMaybeSingleChain(null);
      },
    });

    const res = await postAIMessage(
      new Request(`http://localhost/api/ai-teacher/sessions/${sessionId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Keyingi savolni bering",
          action: "next_question",
          difficulty: "medium",
        }),
      }),
      { params: Promise.resolve({ id: sessionId }) }
    );

    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.error?.code).toBe("AWAITING_ANSWER");
  });

  it("handles empty TXT documents safely without throwing", async () => {
    const out = await extractDocumentPages(Buffer.from("   \n  ", "utf-8"), "txt", 120);
    expect(out.pages).toEqual([]);
    expect(out.totalPages).toBe(0);
  });
});
