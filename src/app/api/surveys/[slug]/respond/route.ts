import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { surveyQuestions, surveyResponses, surveys } from "@/db/schema";
import { clientIdentifier, rateLimit } from "@/lib/auth";

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const ip = await clientIdentifier();
  const limit = await rateLimit("survey", ip, 10, 3600);
  if (!limit.allowed) return Response.json({ ok: false, message: "Submission limit reached for this connection." }, { status: 429 });

  const surveyRows = await db.select().from(surveys).where(and(eq(surveys.slug, slug), eq(surveys.status, "published"))).limit(1);
  const survey = surveyRows[0];
  if (!survey) return Response.json({ ok: false, message: "This consultation is not open." }, { status: 404 });
  if (survey.closesAt && survey.closesAt.getTime() < Date.now()) {
    return Response.json({ ok: false, message: "This consultation has closed." }, { status: 400 });
  }
  const questions = await db.select().from(surveyQuestions).where(eq(surveyQuestions.surveyId, survey.id)).orderBy(asc(surveyQuestions.position));

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ ok: false, message: "Malformed submission." }, { status: 400 });
  }
  const rawAnswers = (body.answers ?? {}) as Record<string, unknown>;
  const answers: Record<string, string | string[]> = {};
  for (const question of questions) {
    const value = rawAnswers[String(question.id)];
    if (question.type === "multiple") {
      const list = Array.isArray(value) ? value.map(String).filter((item) => question.options?.includes(item)) : [];
      if (question.required && list.length === 0) return Response.json({ ok: false, message: `Answer: ${question.prompt}` }, { status: 400 });
      if (list.length) answers[String(question.id)] = list;
    } else if (question.type === "single") {
      const selected = typeof value === "string" && question.options?.includes(value) ? value : "";
      if (question.required && !selected) return Response.json({ ok: false, message: `Answer: ${question.prompt}` }, { status: 400 });
      if (selected) answers[String(question.id)] = selected;
    } else {
      const text = typeof value === "string" ? value.trim().slice(0, 2000) : "";
      if (question.required && !text) return Response.json({ ok: false, message: `Answer: ${question.prompt}` }, { status: 400 });
      if (text) answers[String(question.id)] = text;
    }
  }
  await db.insert(surveyResponses).values({ surveyId: survey.id, answers });
  return Response.json({ ok: true, message: "Thank you. Your response has been recorded." });
}
