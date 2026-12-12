export type KnowledgeBand = "strong" | "average" | "weak";
export type RevisionRating = "know" | "partial" | "relearn";

const INITIAL_SPACED_INTERVALS = [1, 3, 7, 14, 30] as const;

export interface SpacedRepetitionInput {
  currentIntervalDays: number;
  easeFactor: number;
  repetitionCount: number;
  rating: RevisionRating;
  reviewedAt?: Date;
}

export interface SpacedRepetitionResult {
  nextIntervalDays: number;
  nextEaseFactor: number;
  nextRepetitionCount: number;
  nextReviewAt: Date;
  status: "active" | "mastered";
}

/**
 * Spaced repetition: boshlang'ich interval 1/3/7/14/30 kun;
 * keyingi interval foydalanuvchi javob sifatiga qarab moslashtiriladi.
 */
export function calculateNextRevisionSchedule(
  input: SpacedRepetitionInput
): SpacedRepetitionResult {
  const now = input.reviewedAt ?? new Date();
  let nextEase = input.easeFactor;
  let nextReps = input.repetitionCount;
  let nextInterval = 1;

  if (input.rating === "relearn") {
    nextReps = 0;
    nextInterval = INITIAL_SPACED_INTERVALS[0];
    nextEase = Math.max(1.3, Number((input.easeFactor - 0.2).toFixed(2)));
  } else if (input.rating === "partial") {
    nextReps = Math.max(1, input.repetitionCount);
    const idx = Math.min(nextReps, INITIAL_SPACED_INTERVALS.length - 1);
    nextInterval = Math.max(
      1,
      Math.round(Math.min(input.currentIntervalDays, INITIAL_SPACED_INTERVALS[idx]))
    );
    nextEase = Math.max(1.3, Number((input.easeFactor - 0.05).toFixed(2)));
  } else {
    nextReps = input.repetitionCount + 1;
    if (nextReps <= INITIAL_SPACED_INTERVALS.length) {
      nextInterval = INITIAL_SPACED_INTERVALS[nextReps - 1];
    } else {
      nextInterval = Math.min(180, Math.round(input.currentIntervalDays * input.easeFactor));
    }
    nextEase = Math.min(3.0, Number((input.easeFactor + 0.1).toFixed(2)));
  }

  const nextReviewAt = new Date(now.getTime() + nextInterval * 24 * 60 * 60 * 1000);
  const status = nextReps >= 5 && nextInterval >= 30 && input.rating === "know" ? "mastered" : "active";

  return {
    nextIntervalDays: nextInterval,
    nextEaseFactor: nextEase,
    nextRepetitionCount: nextReps,
    nextReviewAt,
    status,
  };
}

export interface MasteryCalculationInput {
  attemptsCount: number;
  correctCount: number;
  kazusScoreAverage?: number | null;
  revisionMasteredRatio?: number | null;
}

export interface MasteryOutput {
  masteryScore: number;
  confidenceLevel: number;
  band: KnowledgeBand;
}

export function calculateTopicMastery(input: MasteryCalculationInput): MasteryOutput {
  if (input.attemptsCount <= 0) {
    return { masteryScore: 0, confidenceLevel: 0, band: "weak" };
  }

  const testAccuracy = (input.correctCount / input.attemptsCount) * 100;
  let weighted = testAccuracy;
  let weightSum = 1;

  if (typeof input.kazusScoreAverage === "number") {
    weighted += input.kazusScoreAverage * 0.4;
    weightSum += 0.4;
  }
  if (typeof input.revisionMasteredRatio === "number") {
    weighted += input.revisionMasteredRatio * 100 * 0.25;
    weightSum += 0.25;
  }

  const masteryScore = Number(Math.max(0, Math.min(100, weighted / weightSum)).toFixed(2));
  // Ishonchlilik darajasi urinishlar soniga qarab ortadi (20 ta savolda 100% ga yetadi)
  const confidenceLevel = Number(Math.min(100, (input.attemptsCount / 20) * 100).toFixed(2));

  const band: KnowledgeBand =
    masteryScore >= 75 ? "strong" : masteryScore >= 50 ? "average" : "weak";

  return { masteryScore, confidenceLevel, band };
}

export interface AdaptiveTaskDraft {
  topic: string;
  taskType: "smart_test" | "revision" | "kazus" | "ai_teacher" | "legal_read";
  title: string;
  description: string;
  dueDate: string;
  estimatedMinutes: number;
}

export function buildAdaptiveWeeklyTasks(
  topicMastery: Array<{ topic: string; masteryScore: number; band: KnowledgeBand; attemptsCount: number }>,
  startDate: Date = new Date()
): { tasks: AdaptiveTaskDraft[]; rationale: string } {
  if (topicMastery.length === 0) {
    const due = startDate.toISOString().slice(0, 10);
    return {
      rationale:
        "Hali real test yoki kazus natijalari mavjud emas. Shaxsiy reja boshlang'ich diagnostika testidan keyin aniq natijalar asosida tuziladi.",
      tasks: [
        {
          topic: "Diagnostika",
          taskType: "smart_test",
          title: "Boshlang'ich diagnostik testni topshirish",
          description: "Mavzular bo'yicha real bilim darajangizni aniqlash uchun ilk testni ishlang.",
          dueDate: due,
          estimatedMinutes: 20,
        },
      ],
    };
  }

  const sorted = [...topicMastery].sort((a, b) => a.masteryScore - b.masteryScore);
  const weak = sorted.filter((t) => t.band === "weak");
  const average = sorted.filter((t) => t.band === "average");
  const strong = sorted.filter((t) => t.band === "strong");

  const tasks: AdaptiveTaskDraft[] = [];
  const addDays = (days: number) => {
    const d = new Date(startDate.getTime() + days * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  };

  weak.slice(0, 3).forEach((item, idx) => {
    tasks.push({
      topic: item.topic,
      taskType: "smart_test",
      title: `${item.topic}: xatolar ustida Smart Test`,
      description: `Joriy o'zlashtirish ${item.masteryScore}% (${item.attemptsCount} urinish). Zaif mavzu bo'yicha amaliy test va izohlarni ko'rib chiqing.`,
      dueDate: addDays(idx),
      estimatedMinutes: 25,
    });
    tasks.push({
      topic: item.topic,
      taskType: "revision",
      title: `${item.topic}: kartochkalarni takrorlash`,
      description: "Qiyin tushuncha va moddalarni Smart Revision orqali mustahkamlang.",
      dueDate: addDays(idx + 1),
      estimatedMinutes: 15,
    });
  });

  average.slice(0, 2).forEach((item, idx) => {
    tasks.push({
      topic: item.topic,
      taskType: "kazus",
      title: `${item.topic}: amaliy kazus yechish`,
      description: `Joriy ko'rsatkich ${item.masteryScore}%. Bilimni mustahkamlash uchun vaziyatli kazus ishlang.`,
      dueDate: addDays(idx + 2),
      estimatedMinutes: 20,
    });
  });

  if (strong.length > 0) {
    const top = strong[0];
    tasks.push({
      topic: top.topic,
      taskType: "revision",
      title: `${top.topic}: qisqa mustahkamlash`,
      description: `Kuchli mavzu (${top.masteryScore}%). Natijani saqlab qolish uchun qisqa takrorlash.`,
      dueDate: addDays(5),
      estimatedMinutes: 10,
    });
  }

  const rationale = `Reja ${topicMastery.length} ta mavzudagi haqiqiy urinishlar asosida tuzildi: ${weak.length} ta zaif, ${average.length} ta o'rtacha va ${strong.length} ta kuchli mavzu aniqlandi.`;

  return { tasks, rationale };
}
