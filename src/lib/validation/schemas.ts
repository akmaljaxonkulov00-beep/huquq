import { z } from "zod";

export const RegisterSchema = z.object({
  fullName: z.string().trim().min(2, "Ism kamida 2 ta belgidan iborat bo'lsin").max(120),
  email: z.string().trim().email("Email manzili noto'g'ri formatda"),
  password: z
    .string()
    .min(8, "Parol kamida 8 ta belgidan iborat bo'lsin")
    .max(128),
});

export const LoginSchema = z.object({
  email: z.string().trim().email("Email manzili noto'g'ri"),
  password: z.string().min(1, "Parolni kiriting"),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().trim().email("Email manzili noto'g'ri"),
});

export const ProfileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional().nullable(),
  targetUniversity: z.string().trim().max(150).optional().nullable(),
  targetExamType: z.enum(["milliy_sertifikat", "dtm_otm", "both"]).default("milliy_sertifikat"),
  bio: z.string().trim().max(500).optional().default(""),
  dailyGoalMinutes: z.number().int().min(10).max(480).default(45),
  weeklyGoalTests: z.number().int().min(1).max(50).default(5),
  leaderboardOptIn: z.boolean().default(false),
  emailNotifications: z.boolean().default(true),
  theme: z.enum(["light", "dark", "system"]).default("system"),
});

export const CreateSmartTestSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  subject: z.string().trim().min(2).max(100).default("Huquqshunoslik"),
  section: z.string().trim().max(120).optional().nullable(),
  topic: z.string().trim().max(150).optional().nullable(),
  difficulty: z.enum(["easy", "medium", "hard", "mixed"]).default("mixed"),
  questionCount: z.number().int().min(1).max(60).default(10),
  timeLimitMinutes: z.number().int().min(1).max(180).optional().nullable(),
  shuffleQuestions: z.boolean().default(true),
  shuffleOptions: z.boolean().default(true),
  mistakesOnly: z.boolean().default(false),
});

export const SaveTestAnswerSchema = z.object({
  questionId: z.string().uuid(),
  selectedOptionIds: z.array(z.string().min(1)).max(10),
  idempotencyKey: z.string().min(4).max(128).optional(),
});

export const StartExamSchema = z.object({
  configId: z.string().uuid(),
});

export const SaveExamAnswerSchema = z.object({
  questionId: z.string().uuid(),
  selectedOptionIds: z.array(z.string().min(1)).max(10).optional(),
  isFlagged: z.boolean().optional(),
  idempotencyKey: z.string().min(4).max(128),
});

export const CreateAISessionSchema = z.object({
  documentId: z.string().uuid(),
  mode: z.enum(["lesson", "qa", "test", "exam"]).default("lesson"),
  title: z.string().trim().min(2).max(160).optional(),
});

export const AskAITeacherSchema = z.object({
  message: z.string().trim().min(1, "Savol yoki javob matnini kiriting").max(4000),
  action: z.enum(["ask", "answer", "next_question", "summarize"]).default("ask"),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
});

export const SubmitKazusSchema = z.object({
  caseId: z.string().uuid(),
  solution: z.string().trim().min(20, "Yechim kamida 20 ta belgidan iborat bo'lsin").max(8000),
});

export const RateRevisionCardSchema = z.object({
  cardId: z.string().uuid(),
  rating: z.enum(["know", "partial", "relearn"]),
});

export const CreateRevisionCardSchema = z.object({
  topic: z.string().trim().min(2).max(150),
  sourceType: z.enum(["mistake", "legal_term", "article", "date", "manual"]).default("manual"),
  frontText: z.string().trim().min(3).max(1000),
  backText: z.string().trim().min(2).max(2000),
  articleRef: z.string().trim().max(150).optional().nullable(),
});

export const UpdateRevisionCardSchema = z.object({
  id: z.string().uuid(),
  topic: z.string().trim().min(2).max(150).optional(),
  frontText: z.string().trim().min(3).max(1000).optional(),
  backText: z.string().trim().min(2).max(2000).optional(),
  articleRef: z.string().trim().max(150).optional().nullable(),
  status: z.enum(["active", "mastered", "archived"]).optional(),
});

export const AdminAchievementSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().min(2).max(80).regex(/^[a-z0-9_]+$/i, "Kod faqat harf, raqam va '_' dan iborat bo'lsin"),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(3).max(500),
  xpReward: z.number().int().min(0).max(5000),
  criteria: z.record(z.unknown()).default({}),
  status: z.enum(["active", "archived"]).default("active"),
});

export const AdminNotificationSchema = z.object({
  userId: z.string().uuid().optional().nullable(),
  broadcast: z.boolean().default(false),
  title: z.string().trim().min(2).max(180),
  body: z.string().trim().min(3).max(2000),
  category: z.enum(["system", "study", "legal", "exam", "achievement"]).default("system"),
  actionUrl: z.string().trim().max(250).optional().nullable(),
});

export const AdminAdjustXpSchema = z.object({
  userId: z.string().uuid(),
  xpDelta: z.number().int().min(-5000).max(5000),
  reason: z.string().trim().min(3).max(250),
});

export const AdminUniversityOnlySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(3).max(220),
  shortName: z.string().trim().min(2).max(40),
  city: z.string().trim().min(2).max(80),
  websiteUrl: z.string().url().optional().nullable().or(z.literal("")),
  description: z.string().trim().max(1000).default(""),
  isDemo: z.boolean().default(false),
  status: z.enum(["draft", "published", "archived"]).default("published"),
});

export const AdminProgramSchema = z.object({
  id: z.string().uuid().optional(),
  universityId: z.string().uuid(),
  name: z.string().trim().min(2).max(200),
  code: z.string().trim().max(40).optional().nullable(),
  studyForm: z.enum(["kunduzgi", "sirtqi", "kechki", "masofaviy"]).default("kunduzgi"),
  language: z.string().trim().min(2).max(60).default("O'zbek"),
  requiredSubjects: z.array(z.string()).min(1),
  academicYear: z.string().trim().min(4).max(30).default("2026-2027"),
  certificateBenefitNote: z.string().trim().min(3).max(1000),
  applicationDeadline: z.string().optional().nullable().or(z.literal("")),
  officialSourceName: z.string().trim().min(2).max(200),
  officialSourceUrl: z.string().url().optional().nullable().or(z.literal("")),
  verifiedAt: z.string().optional().nullable().or(z.literal("")),
  isOutdated: z.boolean().default(false),
  isDemo: z.boolean().default(false),
  status: z.enum(["draft", "published", "archived"]).default("published"),
});

export const AdminQuestionSchema = z.object({
  id: z.string().uuid().optional(),
  subject: z.string().trim().min(2).max(100).default("Huquqshunoslik"),
  section: z.string().trim().min(2).max(120),
  topic: z.string().trim().min(2).max(150),
  difficulty: z.enum(["easy", "medium", "hard"]),
  questionType: z.enum(["single", "multiple"]),
  prompt: z.string().trim().min(5).max(3000),
  options: z
    .array(z.object({ id: z.string().min(1), text: z.string().min(1) }))
    .min(2)
    .max(8),
  correctOptionIds: z.array(z.string().min(1)).min(1),
  explanation: z.string().trim().min(3).max(3000),
  sourceName: z.string().trim().min(2).max(200),
  articleRef: z.string().trim().max(150).optional().nullable(),
  status: z.enum(["draft", "published", "archived"]).default("published"),
  isDemo: z.boolean().default(false),
});

export const AdminExamConfigSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(3).max(180),
  examType: z.string().trim().min(2).max(80),
  description: z.string().trim().max(1000).default(""),
  questionCount: z.number().int().min(1).max(200),
  durationMinutes: z.number().int().min(1).max(360),
  passingScorePercent: z.number().min(0).max(100).default(60),
  scoringRules: z.object({
    correct_points: z.number().default(1),
    wrong_points: z.number().default(0),
    unanswered_points: z.number().default(0),
  }),
  allowedQuestionTypes: z.array(z.enum(["single", "multiple"])).min(1),
  maxAttemptsPerUser: z.number().int().min(1).optional().nullable(),
  hideAnswersUntilSubmit: z.boolean().default(true),
  isOfficialVerified: z.boolean().default(false),
  officialSourceUrl: z.string().url().optional().nullable(),
  isDemo: z.boolean().default(false),
  status: z.enum(["draft", "published", "archived"]).default("published"),
});

export const AdminLegalDocSchema = z.object({
  title: z.string().trim().min(3).max(250),
  docNumber: z.string().trim().max(80).optional().nullable(),
  category: z.string().trim().min(2).max(80),
  sourceName: z.string().trim().min(2).max(200),
  officialUrl: z.string().url().optional().nullable(),
  adoptedDate: z.string().optional().nullable(),
  effectiveDate: z.string().optional().nullable(),
  versionLabel: z.string().trim().min(1).max(80),
  fullText: z.string().trim().min(20),
  summary: z.string().trim().max(1500).default(""),
  isDemo: z.boolean().default(false),
  status: z.enum(["draft", "published", "archived"]).default("published"),
});

export const AdminCaseSchema = z.object({
  title: z.string().trim().min(3).max(200),
  topic: z.string().trim().min(2).max(150),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  facts: z.string().trim().min(20).max(6000),
  questionPrompt: z.string().trim().min(5).max(1000),
  rubric: z
    .array(
      z.object({
        criterion: z.string().trim().min(2),
        max_points: z.number().int().min(1).max(100),
      })
    )
    .min(2),
  verifiedArticles: z.array(z.string()).default([]),
  referenceSolution: z.string().trim().max(5000).default(""),
  sourceName: z.string().trim().min(2).max(200),
  isDemo: z.boolean().default(false),
  status: z.enum(["draft", "published", "archived"]).default("published"),
});

export const AdminUniversitySchema = z.object({
  name: z.string().trim().min(3).max(220),
  shortName: z.string().trim().min(2).max(40),
  city: z.string().trim().min(2).max(80),
  websiteUrl: z.string().url().optional().nullable(),
  description: z.string().trim().max(1000).default(""),
  programName: z.string().trim().min(2).max(200),
  studyForm: z.enum(["kunduzgi", "sirtqi", "kechki", "masofaviy"]).default("kunduzgi"),
  requiredSubjects: z.array(z.string()).min(1),
  academicYear: z.string().trim().min(4).max(30),
  certificateBenefitNote: z.string().trim().min(3).max(1000),
  applicationDeadline: z.string().optional().nullable(),
  officialSourceName: z.string().trim().min(2).max(200),
  officialSourceUrl: z.string().url().optional().nullable(),
  verifiedAt: z.string().optional().nullable(),
  isOutdated: z.boolean().default(false),
  isDemo: z.boolean().default(false),
  status: z.enum(["draft", "published", "archived"]).default("published"),
});
