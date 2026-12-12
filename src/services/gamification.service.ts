export type XPSourceType =
  | "smart_test"
  | "exam"
  | "ai_teacher"
  | "kazus"
  | "revision"
  | "achievement";

export interface XPCalculationInput {
  sourceType: XPSourceType;
  scorePercent?: number;
  questionCount?: number;
  repeatAttemptCountForSameTest?: number;
}

/**
 * XP faqat serverda tasdiqlangan real faoliyatdan hisoblanadi.
 * Bir xil testni cheksiz qayta topshirish orqali XP farming cheklanadi:
 * 2-urinishda 50%, 3+ urinishda 0 XP.
 */
export function calculateEarnedXp(input: XPCalculationInput): number {
  const repeats = input.repeatAttemptCountForSameTest ?? 0;
  if (input.sourceType === "smart_test" && repeats >= 2) {
    return 0;
  }

  let baseXp = 0;
  switch (input.sourceType) {
    case "smart_test": {
      const qCount = Math.max(1, input.questionCount ?? 10);
      const accuracy = Math.max(0, Math.min(100, input.scorePercent ?? 0)) / 100;
      baseXp = Math.round(10 + qCount * 2 * accuracy);
      break;
    }
    case "exam": {
      const qCount = Math.max(1, input.questionCount ?? 20);
      const accuracy = Math.max(0, Math.min(100, input.scorePercent ?? 0)) / 100;
      baseXp = Math.round(30 + qCount * 2.5 * accuracy);
      break;
    }
    case "kazus": {
      const accuracy = Math.max(0, Math.min(100, input.scorePercent ?? 0)) / 100;
      baseXp = Math.round(15 + 35 * accuracy);
      break;
    }
    case "ai_teacher":
      baseXp = 15;
      break;
    case "revision":
      baseXp = 5;
      break;
    case "achievement":
      baseXp = 25;
      break;
  }

  if (input.sourceType === "smart_test" && repeats === 1) {
    return Math.round(baseXp * 0.5);
  }
  return baseXp;
}

export function calculateLevelFromXp(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
} {
  const safeXp = Math.max(0, Math.floor(totalXp));
  const levelSize = 250;
  const level = Math.floor(safeXp / levelSize) + 1;
  const currentLevelXp = safeXp % levelSize;
  const nextLevelXp = levelSize;
  const progressPercent = Math.round((currentLevelXp / nextLevelXp) * 100);
  return { level, currentLevelXp, nextLevelXp, progressPercent };
}

export function getNeutralStreakMessage(streakDays: number, wasReset: boolean): string {
  if (wasReset) {
    return "So'nggi kunlarda tanaffus bo'ldi — bugun 10 daqiqalik mashg'ulot bilan odatni bemalol qayta boshlashingiz mumkin.";
  }
  if (streakDays === 0) {
    return "Ilk mashg'ulotingizni bajaring va kunlik tayyorgarlik ritmini boshlang.";
  }
  return `${streakDays} kunlik barqaror tayyorgarlik ritmi davom etmoqda.`;
}
