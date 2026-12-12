export type QuestionType = "single" | "multiple";

export interface QuestionSnapshot {
  id: string;
  subject: string;
  section: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  question_type: QuestionType;
  prompt: string;
  options: Array<{ id: string; text: string }>;
  correct_option_ids: string[];
  explanation: string;
  source_name: string;
  article_ref?: string | null;
}

export interface ScoringRules {
  correct_points: number;
  wrong_points: number;
  unanswered_points: number;
}

export interface TopicStat {
  total: number;
  correct: number;
  wrong: number;
  unanswered: number;
  accuracyPercent: number;
}

export interface GradedAttemptResult {
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  rawScore: number;
  scorePercent: number;
  topicBreakdown: Record<string, TopicStat>;
  wrongQuestionIds: string[];
  answerResults: Record<string, { isCorrect: boolean; isAnswered: boolean }>;
}

export function areOptionSetsEqual(selected: string[], correct: string[]): boolean {
  const normA = Array.from(new Set(selected)).sort();
  const normB = Array.from(new Set(correct)).sort();
  if (normA.length === 0 || normA.length !== normB.length) return false;
  return normA.every((val, idx) => val === normB[idx]);
}

export function gradeQuestions(
  questions: QuestionSnapshot[],
  answersByQuestionId: Map<string, string[]>,
  rules: ScoringRules = { correct_points: 1, wrong_points: 0, unanswered_points: 0 }
): GradedAttemptResult {
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  let rawScore = 0;

  const topicBreakdown: Record<string, TopicStat> = {};
  const wrongQuestionIds: string[] = [];
  const answerResults: Record<string, { isCorrect: boolean; isAnswered: boolean }> = {};

  for (const q of questions) {
    const selected = answersByQuestionId.get(q.id) ?? [];
    const isAnswered = selected.length > 0;
    const isCorrect = isAnswered && areOptionSetsEqual(selected, q.correct_option_ids);

    if (!topicBreakdown[q.topic]) {
      topicBreakdown[q.topic] = {
        total: 0,
        correct: 0,
        wrong: 0,
        unanswered: 0,
        accuracyPercent: 0,
      };
    }

    const stat = topicBreakdown[q.topic];
    stat.total += 1;

    if (!isAnswered) {
      unansweredCount += 1;
      stat.unanswered += 1;
      rawScore += rules.unanswered_points;
    } else if (isCorrect) {
      correctCount += 1;
      stat.correct += 1;
      rawScore += rules.correct_points;
    } else {
      wrongCount += 1;
      stat.wrong += 1;
      rawScore += rules.wrong_points;
      wrongQuestionIds.push(q.id);
    }

    answerResults[q.id] = { isCorrect, isAnswered };
  }

  for (const topic of Object.keys(topicBreakdown)) {
    const s = topicBreakdown[topic];
    s.accuracyPercent = s.total > 0 ? Number(((s.correct / s.total) * 100).toFixed(2)) : 0;
  }

  const maxPossible = questions.length * Math.max(rules.correct_points, 1);
  const scorePercent =
    questions.length > 0
      ? Number(Math.max(0, Math.min(100, (rawScore / maxPossible) * 100)).toFixed(2))
      : 0;

  return {
    totalQuestions: questions.length,
    correctCount,
    wrongCount,
    unansweredCount,
    rawScore: Number(rawScore.toFixed(2)),
    scorePercent,
    topicBreakdown,
    wrongQuestionIds,
    answerResults,
  };
}

export function isServerDeadlineExpired(
  deadlineIso: string | Date | null | undefined,
  now: Date = new Date()
): boolean {
  if (!deadlineIso) return false;
  const deadline = typeof deadlineIso === "string" ? new Date(deadlineIso) : deadlineIso;
  if (Number.isNaN(deadline.getTime())) return false;
  return now.getTime() >= deadline.getTime();
}

export function getRemainingServerSeconds(
  deadlineIso: string | Date,
  now: Date = new Date()
): number {
  const deadline = typeof deadlineIso === "string" ? new Date(deadlineIso) : deadlineIso;
  if (Number.isNaN(deadline.getTime())) return 0;
  return Math.max(0, Math.floor((deadline.getTime() - now.getTime()) / 1000));
}

export function sanitizeQuestionsForActiveExam(
  questions: QuestionSnapshot[],
  hideAnswersUntilSubmit: boolean
) {
  if (!hideAnswersUntilSubmit) return questions;
  return questions.map((q) => ({
    id: q.id,
    subject: q.subject,
    section: q.section,
    topic: q.topic,
    difficulty: q.difficulty,
    question_type: q.question_type,
    prompt: q.prompt,
    options: q.options,
  }));
}
