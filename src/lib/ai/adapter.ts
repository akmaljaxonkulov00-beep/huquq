import { z } from "zod";
import {
  getServerEnv,
  isAiProviderRestrictedForMinors,
  isProviderReady,
  type AIProviderName,
} from "@/lib/env";
import { getAIModelConfig, logAISafeEvent } from "@/lib/ai/config";

export interface AIMessageInput {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AICompletionRequest {
  messages: AIMessageInput[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export interface AICompletionResponse {
  content: string;
  provider: string;
  model: string;
  usageTokens: number;
}

export interface AIProviderAdapter {
  readonly providerName: string;
  isAvailable(): boolean;
  complete(request: AICompletionRequest): Promise<AICompletionResponse>;
  generateStructured<T>(
    request: AICompletionRequest,
    schema: z.ZodType<T>
  ): Promise<{ data: T; usageTokens: number; provider: string; model: string }>;
}

export class AINotConfiguredError extends Error {
  readonly code = "AI_NOT_CONFIGURED";
  constructor(
    message = "AI provayderi sozlanmagan. Server muhitida AI_PROVIDER va tegishli API kalitini kiriting."
  ) {
    super(message);
    this.name = "AINotConfiguredError";
  }
}

export class AIProviderComplianceError extends Error {
  readonly code = "AI_PROVIDER_COMPLIANCE_BLOCKED";
  constructor(
    provider: string,
    message = `Tanlangan "${provider}" provayderi AI_MINOR_COMPLIANCE_MODE=strict rejimida cheklangan.`
  ) {
    super(message);
    this.name = "AIProviderComplianceError";
  }
}

export class AIOutputValidationError extends Error {
  readonly code = "AI_OUTPUT_INVALID";
  constructor(message = "AI javobi kutilgan tuzilmaga mos kelmadi.") {
    super(message);
    this.name = "AIOutputValidationError";
  }
}

function extractJsonBlock(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstBrace = raw.indexOf("{");
  const lastBrace = raw.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return raw.slice(firstBrace, lastBrace + 1);
  }
  return raw.trim();
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

abstract class BaseAIAdapter implements AIProviderAdapter {
  abstract readonly providerName: AIProviderName;
  protected readonly isFallback: boolean;

  constructor(isFallback = false) {
    this.isFallback = isFallback;
  }

  abstract isAvailable(): boolean;
  abstract complete(request: AICompletionRequest): Promise<AICompletionResponse>;

  async generateStructured<T>(
    request: AICompletionRequest,
    schema: z.ZodType<T>
  ): Promise<{ data: T; usageTokens: number; provider: string; model: string }> {
    const cfg = getAIModelConfig(this.providerName, this.isFallback);
    let lastError: unknown;

    for (let attempt = 0; attempt <= cfg.maxRetries; attempt += 1) {
      try {
        const response = await this.complete({ ...request, jsonMode: true });
        const jsonText = extractJsonBlock(response.content);
        const parsed = JSON.parse(jsonText);
        const validated = schema.safeParse(parsed);
        if (validated.success) {
          return {
            data: validated.data,
            usageTokens: response.usageTokens,
            provider: response.provider,
            model: response.model,
          };
        }
        lastError = new AIOutputValidationError(
          `AI JSON schema xatosi: ${validated.error.issues.map((i) => i.message).join("; ")}`
        );
      } catch (err) {
        if (err instanceof AINotConfiguredError || err instanceof AIProviderComplianceError) {
          throw err;
        }
        lastError =
          err instanceof SyntaxError
            ? new AIOutputValidationError(err.message)
            : err;
      }
    }

    logAISafeEvent({
      event: "ai_request_error",
      provider: this.providerName,
      model: cfg.chatModel,
      reason:
        lastError instanceof AIOutputValidationError
          ? "structured_output_validation_failed"
          : "provider_request_failed",
    });

    throw lastError instanceof Error ? lastError : new AIOutputValidationError();
  }
}

class OpenAIAdapter extends BaseAIAdapter {
  readonly providerName = "openai" as const;

  isAvailable(): boolean {
    return isProviderReady("openai");
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
    const env = getServerEnv();
    const cfg = getAIModelConfig("openai", this.isFallback);
    if (!this.isAvailable()) throw new AINotConfiguredError();
    const model = cfg.chatModel || "gpt-4o-mini";
    const started = Date.now();

    const res = await fetchWithTimeout(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.openaiApiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: request.messages,
          temperature: request.temperature ?? cfg.temperature,
          max_tokens: request.maxTokens ?? cfg.maxTokens,
          ...(request.jsonMode ? { response_format: { type: "json_object" } } : {}),
        }),
      },
      cfg.timeoutMs
    );

    if (!res.ok) {
      logAISafeEvent({
        event: "ai_request_error",
        provider: this.providerName,
        model,
        statusCode: res.status,
        durationMs: Date.now() - started,
        reason: "provider_http_error",
      });
      throw new Error(`OpenAI API xatosi: ${res.status}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { total_tokens?: number };
    };

    logAISafeEvent({
      event: "ai_request_ok",
      provider: this.providerName,
      model,
      statusCode: 200,
      durationMs: Date.now() - started,
    });

    return {
      content: json.choices?.[0]?.message?.content ?? "",
      provider: this.providerName,
      model,
      usageTokens: json.usage?.total_tokens ?? 0,
    };
  }
}

class AnthropicAdapter extends BaseAIAdapter {
  readonly providerName = "anthropic" as const;

  isAvailable(): boolean {
    return isProviderReady("anthropic");
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
    const env = getServerEnv();
    const cfg = getAIModelConfig("anthropic", this.isFallback);
    if (!this.isAvailable()) throw new AINotConfiguredError();
    const model = cfg.chatModel || "claude-3-5-sonnet-latest";
    const started = Date.now();

    const system = request.messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");

    const messages = request.messages
      .filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role, content: m.content }));

    const res = await fetchWithTimeout(
      "https://api.anthropic.com/v1/messages",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": env.anthropicApiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: request.maxTokens ?? cfg.maxTokens,
          temperature: request.temperature ?? cfg.temperature,
          ...(system ? { system } : {}),
          messages,
        }),
      },
      cfg.timeoutMs
    );

    if (!res.ok) {
      logAISafeEvent({
        event: "ai_request_error",
        provider: this.providerName,
        model,
        statusCode: res.status,
        durationMs: Date.now() - started,
        reason: "provider_http_error",
      });
      throw new Error(`Anthropic API xatosi: ${res.status}`);
    }

    const json = (await res.json()) as {
      content?: Array<{ text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };

    const usage =
      (json.usage?.input_tokens ?? 0) + (json.usage?.output_tokens ?? 0);

    logAISafeEvent({
      event: "ai_request_ok",
      provider: this.providerName,
      model,
      statusCode: 200,
      durationMs: Date.now() - started,
    });

    return {
      content: json.content?.[0]?.text ?? "",
      provider: this.providerName,
      model,
      usageTokens: usage,
    };
  }
}

class GeminiAdapter extends BaseAIAdapter {
  readonly providerName = "gemini" as const;

  isAvailable(): boolean {
    return isProviderReady("gemini");
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
    if (isAiProviderRestrictedForMinors("gemini")) {
      throw new AIProviderComplianceError("gemini");
    }
    const env = getServerEnv();
    const cfg = getAIModelConfig("gemini", this.isFallback);
    if (!this.isAvailable()) throw new AINotConfiguredError();
    const model = cfg.chatModel || "gemini-flash-lite-latest";
    const started = Date.now();

    const systemInstruction = request.messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");

    const contents = request.messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      }));

    const res = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.geminiApiKey,
        },
        body: JSON.stringify({
          ...(systemInstruction
            ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
            : {}),
          contents,
          generationConfig: {
            temperature: request.temperature ?? cfg.temperature,
            maxOutputTokens: request.maxTokens ?? cfg.maxTokens,
            ...(request.jsonMode ? { responseMimeType: "application/json" } : {}),
          },
        }),
      },
      cfg.timeoutMs
    );

    if (!res.ok) {
      logAISafeEvent({
        event: "ai_request_error",
        provider: this.providerName,
        model,
        statusCode: res.status,
        durationMs: Date.now() - started,
        reason: "provider_http_error",
      });
      throw new Error(`Gemini API xatosi: ${res.status}`);
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { totalTokenCount?: number };
    };

    logAISafeEvent({
      event: "ai_request_ok",
      provider: this.providerName,
      model,
      statusCode: 200,
      durationMs: Date.now() - started,
    });

    return {
      content: json.candidates?.[0]?.content?.parts?.[0]?.text ?? "",
      provider: this.providerName,
      model,
      usageTokens: json.usageMetadata?.totalTokenCount ?? 0,
    };
  }
}

class GroqAdapter extends BaseAIAdapter {
  readonly providerName = "groq" as const;

  isAvailable(): boolean {
    return isProviderReady("groq");
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
    if (isAiProviderRestrictedForMinors("groq")) {
      throw new AIProviderComplianceError("groq");
    }
    const env = getServerEnv();
    const cfg = getAIModelConfig("groq", this.isFallback);
    if (!this.isAvailable()) throw new AINotConfiguredError();
    const model = cfg.chatModel || "openai/gpt-oss-120b";
    const started = Date.now();

    const res = await fetchWithTimeout(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.groqApiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: request.messages,
          temperature: request.temperature ?? cfg.temperature,
          max_tokens: request.maxTokens ?? cfg.maxTokens,
          ...(request.jsonMode ? { response_format: { type: "json_object" } } : {}),
        }),
      },
      cfg.timeoutMs
    );

    if (!res.ok) {
      logAISafeEvent({
        event: "ai_request_error",
        provider: this.providerName,
        model,
        statusCode: res.status,
        durationMs: Date.now() - started,
        reason: "provider_http_error",
      });
      throw new Error(`Groq API xatosi: ${res.status}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { total_tokens?: number };
    };

    logAISafeEvent({
      event: "ai_request_ok",
      provider: this.providerName,
      model,
      statusCode: 200,
      durationMs: Date.now() - started,
    });

    return {
      content: json.choices?.[0]?.message?.content ?? "",
      provider: this.providerName,
      model,
      usageTokens: json.usage?.total_tokens ?? 0,
    };
  }
}

class RestrictedComplianceAdapter extends BaseAIAdapter {
  readonly providerName: AIProviderName;
  constructor(providerName: AIProviderName) {
    super(false);
    this.providerName = providerName;
  }
  isAvailable(): boolean {
    return false;
  }
  async complete(): Promise<AICompletionResponse> {
    logAISafeEvent({
      event: "ai_compliance_blocked",
      provider: this.providerName,
      reason: "minor_compliance_strict_mode",
    });
    throw new AIProviderComplianceError(this.providerName);
  }
}

class UnconfiguredAIAdapter extends BaseAIAdapter {
  readonly providerName = "none" as const;
  isAvailable(): boolean {
    return false;
  }
  async complete(): Promise<AICompletionResponse> {
    throw new AINotConfiguredError();
  }
}

function buildAdapterFor(
  provider: AIProviderName,
  isFallback = false
): AIProviderAdapter {
  if (isAiProviderRestrictedForMinors(provider)) {
    return new RestrictedComplianceAdapter(provider);
  }
  if (!isProviderReady(provider)) {
    return new UnconfiguredAIAdapter();
  }
  if (provider === "openai") return new OpenAIAdapter(isFallback);
  if (provider === "anthropic") return new AnthropicAdapter(isFallback);
  if (provider === "gemini") return new GeminiAdapter(isFallback);
  if (provider === "groq") return new GroqAdapter(isFallback);
  return new UnconfiguredAIAdapter();
}

export function getAIAdapter(providerOverride?: AIProviderName): AIProviderAdapter {
  const env = getServerEnv();
  return buildAdapterFor(providerOverride ?? env.aiProvider, false);
}

export function getFallbackAIAdapter(): AIProviderAdapter | null {
  const env = getServerEnv();
  if (
    env.aiFallbackProvider === "none" ||
    env.aiFallbackProvider === env.aiProvider
  ) {
    return null;
  }
  if (!isProviderReady(env.aiFallbackProvider)) return null;
  return buildAdapterFor(env.aiFallbackProvider, true);
}
