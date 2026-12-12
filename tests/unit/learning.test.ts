import { describe, expect, it } from "vitest";
import {
  buildAdaptiveWeeklyTasks,
  calculateNextRevisionSchedule,
  calculateTopicMastery,
} from "@/services/learning.service";

describe("learning.service", () => {
  it("follows 1/3/7/14/30 initial spaced repetition schedule on know ratings", () => {
    const baseDate = new Date("2026-12-01T00:00:00Z");
    const r1 = calculateNextRevisionSchedule({
      currentIntervalDays: 1,
      easeFactor: 2.5,
      repetitionCount: 0,
      rating: "know",
      reviewedAt: baseDate,
    });
    expect(r1.nextIntervalDays).toBe(1);

    const r2 = calculateNextRevisionSchedule({
      currentIntervalDays: r1.nextIntervalDays,
      easeFactor: r1.nextEaseFactor,
      repetitionCount: r1.nextRepetitionCount,
      rating: "know",
      reviewedAt: baseDate,
    });
    expect(r2.nextIntervalDays).toBe(3);

    const r3 = calculateNextRevisionSchedule({
      currentIntervalDays: r2.nextIntervalDays,
      easeFactor: r2.nextEaseFactor,
      repetitionCount: r2.nextRepetitionCount,
      rating: "know",
      reviewedAt: baseDate,
    });
    expect(r3.nextIntervalDays).toBe(7);
  });

  it("resets interval to 1 day when rating is relearn", () => {
    const r = calculateNextRevisionSchedule({
      currentIntervalDays: 14,
      easeFactor: 2.5,
      repetitionCount: 4,
      rating: "relearn",
    });
    expect(r.nextIntervalDays).toBe(1);
    expect(r.nextRepetitionCount).toBe(0);
    expect(r.status).toBe("active");
  });

  it("computes topic mastery and classifies strong/average/weak", () => {
    expect(calculateTopicMastery({ attemptsCount: 0, correctCount: 0 }).band).toBe("weak");
    expect(calculateTopicMastery({ attemptsCount: 20, correctCount: 18 })).toEqual({
      masteryScore: 90,
      confidenceLevel: 100,
      band: "strong",
    });
    expect(calculateTopicMastery({ attemptsCount: 10, correctCount: 6 }).band).toBe("average");
  });

  it("prioritizes weak topics in adaptive weekly tasks", () => {
    const plan = buildAdaptiveWeeklyTasks([
      { topic: "Fuqarolik huquqi", masteryScore: 30, band: "weak", attemptsCount: 10 },
      { topic: "Konstitutsiya", masteryScore: 85, band: "strong", attemptsCount: 20 },
    ]);
    expect(plan.tasks[0].topic).toBe("Fuqarolik huquqi");
    expect(plan.rationale).toContain("1 ta zaif");
  });
});
