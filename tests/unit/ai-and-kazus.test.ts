import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  AINotConfiguredError,
  AIOutputValidationError,
  AIProviderComplianceError,
  getAIAdapter,
} from "@/lib/ai/adapter";
import { generateStructuredAIResponse } from "@/lib/ai/service";
import { isAiConfigured, isAiProviderRestrictedForMinors } from "@/lib/env";
import { answerFromUploadedMaterial } from "@/services/ai-teacher.service";
import { evaluateKazusSolution } from "@/services/kazus.service";

describe("AI adapter, fallback, minor compliance, AI Teacher RAG & Kazus Lab grounding", () => {
  const origEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...origEnv };
    vi.restoreAllMocks();
  });

  it("throws AINotConfiguredError when AI_PROVIDER is not configured", async () => {
    process.env.AI_PROVIDER = "none";
    process.env.AI_FALLBACK_PROVIDER = "none";
    const adapter = getAIAdapter();
    expect(adapter.isAvailable()).toBe(false);
    await expect(
      adapter.complete({ messages: [{ role: "user", content: "Salom" }] })
    ).rejects.toBeInstanceOf(AINotConfiguredError);
  });

  it("enables Groq and Gemini in standard mode and fails over from primary to fallback", async () => {
    process.env.AI_MINOR_COMPLIANCE_MODE = "standard";
    process.env.AI_PROVIDER = "groq";
    process.env.GROQ_API_KEY = "test-groq-key";
    process.env.AI_FALLBACK_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.AI_MAX_RETRIES = "0";

    expect(isAiProviderRestrictedForMinors("groq")).toBe(false);
    expect(isAiProviderRestrictedForMinors("gemini")).toBe(false);
    expect(isAiConfigured()).toBe(true);

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("api.groq.com")) {
        return new Response("Server overloaded", { status: 503 });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify({ ok: true, reply: "Gemini zaxira javobi" }) }],
              },
            },
          ],
          usageMetadata: { totalTokenCount: 42 },
        }),
        { status: 200 }
      );
    });

    const out = await generateStructuredAIResponse(
      { messages: [{ role: "user", content: "Salom" }] },
      z.object({ ok: z.boolean(), reply: z.string() })
    );

    expect(out.provider).toBe("gemini");
    expect(out.data.reply).toBe("Gemini zaxira javobi");
    expect(out.usageTokens).toBe(42);
  });

  it("blocks self-serve Gemini and Groq providers when AI_MINOR_COMPLIANCE_MODE=strict", async () => {
    process.env.AI_MINOR_COMPLIANCE_MODE = "strict";

    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";
    expect(isAiProviderRestrictedForMinors("gemini")).toBe(true);
    await expect(
      getAIAdapter().complete({ messages: [{ role: "user", content: "Salom" }] })
    ).rejects.toBeInstanceOf(AIProviderComplianceError);

    process.env.AI_PROVIDER = "groq";
    process.env.GROQ_API_KEY = "test-groq-key";
    expect(isAiProviderRestrictedForMinors("groq")).toBe(true);
    await expect(
      getAIAdapter().complete({ messages: [{ role: "user", content: "Salom" }] })
    ).rejects.toBeInstanceOf(AIProviderComplianceError);
  });

  it("supports Anthropic commercial adapter with minor-safety system guardrail", async () => {
    process.env.AI_MINOR_COMPLIANCE_MODE = "strict";
    process.env.AI_PROVIDER = "anthropic";
    process.env.ANTHROPIC_API_KEY = "test-anthropic-key";
    expect(isAiConfigured()).toBe(true);

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          content: [{ text: "Huquqiy tushuntirish" }],
          usage: { input_tokens: 10, output_tokens: 15 },
        }),
        { status: 200 }
      )
    );

    const res = await getAIAdapter().complete({
      messages: [{ role: "user", content: "Konstitutsiya nima?" }],
    });
    expect(res.provider).toBe("anthropic");
    expect(res.usageTokens).toBe(25);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("retries and throws AIOutputValidationError on malformed AI JSON output", async () => {
    process.env.AI_PROVIDER = "openai";
    process.env.AI_FALLBACK_PROVIDER = "none";
    process.env.OPENAI_API_KEY = "sk-test-fake-key";
    process.env.AI_MAX_RETRIES = "1";

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "noto'g'ri json matn" } }],
          usage: { total_tokens: 12 },
        }),
        { status: 200 }
      )
    );

    const adapter = getAIAdapter();
    const schema = z.object({ answer: z.string() });

    await expect(
      adapter.generateStructured({ messages: [{ role: "user", content: "Test" }] }, schema)
    ).rejects.toBeInstanceOf(AIOutputValidationError);

    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("returns grounded not-found response when uploaded chunks do not match question", async () => {
    const res = await answerFromUploadedMaterial({
      question: "Kvant mexanikasi haqida nima deyilgan?",
      mode: "qa",
      documentTitle: "Konstitutsiya konspekti",
      chunks: [
        {
          id: "c-1",
          chunkIndex: 0,
          content: "1-modda. O'zbekiston suveren demokratik respublikadir.",
          pageNumber: 1,
          chapterTitle: "I bob",
          articleRef: "1-modda",
        },
      ],
    });

    expect(res.result.notFoundInMaterial).toBe(true);
    expect(res.result.usedExternalKnowledge).toBe(false);
    expect(res.result.citations).toEqual([]);
    expect(res.result.answer).toMatch(/Yuklangan materialda bu savolga javob topilmadi/i);
  });

  it("strips hallucinated articles and discloses uncertainty in Kazus Lab when articles are unverified", async () => {
    process.env.AI_PROVIDER = "openai";
    process.env.AI_FALLBACK_PROVIDER = "none";
    process.env.OPENAI_API_KEY = "sk-test-fake-key";

    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  criteriaScores: [
                    {
                      criterion: "Huquqiy muammoni aniqlash",
                      score: 20,
                      maxPoints: 25,
                      feedback: "Yaxshi tahlil.",
                      strength: "Muammo aniq ko'rsatilgan.",
                      improvement: "Asoslashni kuchaytiring.",
                    },
                  ],
                  totalScore: 20,
                  citedArticles: ["999-modda (uydirma)", "24-modda"],
                  uncertaintyDisclosed: false,
                  uncertaintyNote: null,
                  overallSummary: "O'quv tahlili tayyor.",
                }),
              },
            },
          ],
          usage: { total_tokens: 150 },
        }),
        { status: 200 }
      )
    );

    const out = await evaluateKazusSolution({
      caseTitle: "Mehnat shartnomasi",
      facts: "Xodim ogohlantirishsiz ishdan bo'shatildi.",
      questionPrompt: "Vaziyatni huquqiy tahlil qiling.",
      studentSolution: "Ish beruvchi mehnat qonunchiligi tartibini buzgan.",
      rubric: [{ criterion: "Huquqiy muammoni aniqlash", max_points: 25 }],
      verifiedArticles: [
        { articleNumber: "24-modda", content: "Mehnat shartnomasini bekor qilish tartibi." },
      ],
    });

    expect(out.evaluation.citedArticles).toEqual(["24-modda"]);
    expect(out.evaluation.uncertaintyDisclosed).toBe(true);
    expect(out.evaluation.uncertaintyNote).toBeTruthy();
  });
});
