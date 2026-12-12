import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";

interface BucketEntry {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, BucketEntry>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export function checkRateLimit(
  key: string,
  maxRequests?: number,
  windowMs?: number
): RateLimitResult {
  const env = getServerEnv();
  const limit = maxRequests ?? env.rateLimitMaxRequests;
  const windowDuration = windowMs ?? env.rateLimitWindowMs;
  const now = Date.now();

  const existing = memoryBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const next: BucketEntry = { count: 1, resetAt: now + windowDuration };
    memoryBuckets.set(key, next);
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt: next.resetAt };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  memoryBuckets.set(key, existing);
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

export function resetRateLimitStore() {
  memoryBuckets.clear();
}

export function apiOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function apiError(
  code: string,
  message: string,
  status = 400,
  details?: unknown
) {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}
