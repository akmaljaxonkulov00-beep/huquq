import { z } from "zod";
import { generateStructuredAIResponse } from "@/lib/ai/service";

export const KazusEvaluationSchema = z.object({
  criteriaScores: z.array(
    z.object({
      criterion: z.string(),
      score: z.number().min(0),
      maxPoints: z.number().min(1),
      feedback: z.string(),
      strength: z.string(),
      improvement: z.string(),
    })
  ),
  totalScore: z.number().min(0).max(100),
  citedArticles: z.array(z.string()),
  uncertaintyDisclosed: z.boolean(),
  uncertaintyNote: z.string().nullable().optional(),
  overallSummary: z.string(),
});

export type KazusEvaluationOutput = z.infer<typeof KazusEvaluationSchema>;

export interface KazusRubricItem {
  criterion: string;
  max_points: number;
}

export async function evaluateKazusSolution(params: {
  caseTitle: string;
  facts: string;
  questionPrompt: string;
  studentSolution: string;
  rubric: KazusRubricItem[];
  verifiedArticles: Array<{ articleNumber: string; content: string }>;
}): Promise<{
  evaluation: KazusEvaluationOutput;
  usageTokens: number;
  provider: string;
  model: string;
}> {
  const verifiedBlock =
    params.verifiedArticles.length > 0
      ? params.verifiedArticles
          .map((a) => `${a.articleNumber}: ${a.content}`)
          .join("\n\n")
      : "TEKSHIRILGAN MODDA MATNI BAZAGA BIRIKTIRILMAGAN.";

  const rubricBlock = params.rubric
    .map((r) => `- ${r.criterion} (maksimal ${r.max_points} ball)`)
    .join("\n");

  const structured = await generateStructuredAIResponse(
    {
      messages: [
        {
          role: "system",
          content: `Sen HuquqLab Kazus Lab baholovchisisisan. O'zbek tilida javob ber.
QAT'IY QOIDA:
1. Tegishli qonun moddasini FAQAT "TEKSHIRILGAN HUQUQIY MANBALAR" ro'yxatidan ko'rsat.
2. Agar tekshirilgan bazada aniq modda raqami bo'lmasa yoki ishonch hosil qilmasang, MODDA RAQAMINI TAXMIN QILMA! "uncertaintyDisclosed": true qilib, noaniqlikni ochiq yoz.
3. Bu tahlil o'quv maqsadida beriladi, rasmiy huquqiy maslahat emas.`,
        },
        {
          role: "user",
          content: `Kazus: ${params.caseTitle}
Vaziyat: ${params.facts}
Topshiriq: ${params.questionPrompt}

Baholash rubrikasi:
${rubricBlock}

TEKSHIRILGAN HUQUQIY MANBALAR:
${verifiedBlock}

O'quvchining javobi:
${params.studentSolution}

Quyidagi JSON formatda qat'iy javob qaytar:
{
  "criteriaScores": [
    {"criterion": "string", "score": number, "maxPoints": number, "feedback": "string", "strength": "string", "improvement": "string"}
  ],
  "totalScore": number,
  "citedArticles": ["faqat tekshirilgan manbadagi modda"],
  "uncertaintyDisclosed": boolean,
  "uncertaintyNote": string|null,
  "overallSummary": "string"
}`,
        },
      ],
    },
    KazusEvaluationSchema
  );

  // Server-side invariant: agar tekshirilgan moddalar bo'sh bo'lsa, citedArticles ni tozalaymiz va uncertaintyDisclosed=true kafolatlaymiz
  const allowedRefs = new Set(params.verifiedArticles.map((a) => a.articleNumber));
  const sanitizedCited = structured.data.citedArticles.filter((ref) =>
    allowedRefs.has(ref)
  );
  const needsDisclosure =
    params.verifiedArticles.length === 0 ||
    sanitizedCited.length !== structured.data.citedArticles.length;

  return {
    evaluation: {
      ...structured.data,
      citedArticles: sanitizedCited,
      uncertaintyDisclosed:
        structured.data.uncertaintyDisclosed || needsDisclosure,
      uncertaintyNote:
        structured.data.uncertaintyNote ||
        (needsDisclosure
          ? "Ushbu kazusga tekshirilgan rasmiy moddalar bazasi biriktirilmaganligi sababli aniq modda raqamlari taxmin qilinmadi."
          : null),
    },
    usageTokens: structured.usageTokens,
    provider: structured.provider,
    model: structured.model,
  };
}
