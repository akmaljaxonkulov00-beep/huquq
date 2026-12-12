import { describe, expect, it } from "vitest";
import {
  areOptionSetsEqual,
  getRemainingServerSeconds,
  gradeQuestions,
  isServerDeadlineExpired,
  sanitizeQuestionsForActiveExam,
  type QuestionSnapshot,
} from "@/services/scoring.service";

const sampleQuestions: QuestionSnapshot[] = [
  {
    id: "q1",
    subject: "Huquqshunoslik",
    section: "Konstitutsiya",
    topic: "Hokimiyat",
    difficulty: "easy",
    question_type: "single",
    prompt: "Savol 1",
    options: [
      { id: "a", text: "A" },
      { id: "b", text: "B" },
    ],
    correct_option_ids: ["a"],
    explanation: "Izoh 1",
    source_name: "Manba 1",
  },
  {
    id: "q2",
    subject: "Huquqshunoslik",
    section: "Mehnat",
    topic: "Shartnoma",
    difficulty: "medium",
    question_type: "multiple",
    prompt: "Savol 2",
    options: [
      { id: "a", text: "A" },
      { id: "b", text: "B" },
      { id: "c", text: "C" },
    ],
    correct_option_ids: ["a", "c"],
    explanation: "Izoh 2",
    source_name: "Manba 2",
  },
  {
    id: "q3",
    subject: "Huquqshunoslik",
    section: "Mehnat",
    topic: "Shartnoma",
    difficulty: "hard",
    question_type: "single",
    prompt: "Savol 3",
    options: [
      { id: "a", text: "A" },
      { id: "b", text: "B" },
    ],
    correct_option_ids: ["b"],
    explanation: "Izoh 3",
    source_name: "Manba 3",
  },
];

describe("scoring.service", () => {
  it("compares single and multiple option sets accurately regardless of order", () => {
    expect(areOptionSetsEqual(["c", "a"], ["a", "c"])).toBe(true);
    expect(areOptionSetsEqual(["a"], ["a", "c"])).toBe(false);
    expect(areOptionSetsEqual([], ["a"])).toBe(false);
  });

  it("grades questions with topic breakdown and wrong IDs", () => {
    const answers = new Map<string, string[]>([
      ["q1", ["a"]],
      ["q2", ["a", "b"]],
    ]);

    const res = gradeQuestions(sampleQuestions, answers);
    expect(res.totalQuestions).toBe(3);
    expect(res.correctCount).toBe(1);
    expect(res.wrongCount).toBe(1);
    expect(res.unansweredCount).toBe(1);
    expect(res.scorePercent).toBe(33.33);
    expect(res.wrongQuestionIds).toEqual(["q2"]);
    expect(res.topicBreakdown["Hokimiyat"].accuracyPercent).toBe(100);
    expect(res.topicBreakdown["Shartnoma"].accuracyPercent).toBe(0);
  });

  it("enforces server deadline expiration and remaining seconds", () => {
    const now = new Date("2026-12-07T12:00:00Z");
    expect(isServerDeadlineExpired("2026-12-07T11:59:59Z", now)).toBe(true);
    expect(isServerDeadlineExpired("2026-12-07T12:05:00Z", now)).toBe(false);
    expect(getRemainingServerSeconds("2026-12-07T12:05:00Z", now)).toBe(300);
    expect(getRemainingServerSeconds("2026-12-07T11:50:00Z", now)).toBe(0);
  });

  it("strips correct_option_ids during active hidden exam", () => {
    const safe = sanitizeQuestionsForActiveExam(sampleQuestions, true);
    expect("correct_option_ids" in safe[0]).toBe(false);
    expect("explanation" in safe[0]).toBe(false);
  });
});
