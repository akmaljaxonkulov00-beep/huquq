import { describe, expect, it } from "vitest";
import {
  calculateEarnedXp,
  calculateLevelFromXp,
  getNeutralStreakMessage,
} from "@/services/gamification.service";

describe("gamification.service", () => {
  it("prevents XP farming on repeated identical smart tests", () => {
    const first = calculateEarnedXp({
      sourceType: "smart_test",
      scorePercent: 100,
      questionCount: 10,
      repeatAttemptCountForSameTest: 0,
    });
    const second = calculateEarnedXp({
      sourceType: "smart_test",
      scorePercent: 100,
      questionCount: 10,
      repeatAttemptCountForSameTest: 1,
    });
    const third = calculateEarnedXp({
      sourceType: "smart_test",
      scorePercent: 100,
      questionCount: 10,
      repeatAttemptCountForSameTest: 2,
    });

    expect(first).toBe(30);
    expect(second).toBe(15);
    expect(third).toBe(0);
  });

  it("calculates level progress cleanly", () => {
    expect(calculateLevelFromXp(0).level).toBe(1);
    expect(calculateLevelFromXp(250).level).toBe(2);
    expect(calculateLevelFromXp(375).progressPercent).toBe(50);
  });

  it("uses neutral non-punitive streak reset messaging", () => {
    const msg = getNeutralStreakMessage(0, true);
    expect(msg).not.toMatch(/jazo|yutqaz|yo'qotdingiz/i);
  });
});
