import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { surveyQuestions, surveys } from "@/db/schema";
import { SurveyResponseForm } from "@/components/public-forms";

export const dynamic = "force-dynamic";

export default async function SurveyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const rows = await db.select().from(surveys).where(and(eq(surveys.slug, slug), eq(surveys.status, "published"))).limit(1);
  const survey = rows[0];
  if (!survey) notFound();
  const questions = await db.select().from(surveyQuestions).where(eq(surveyQuestions.surveyId, survey.id)).orderBy(asc(surveyQuestions.position));
  return (
    <div className="wrap max-w-2xl py-10">
      <p className="eyebrow">Community consultation</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">{survey.title}</h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-ink-600">{survey.description}</p>
      <div className="mt-6">
        <SurveyResponseForm
          survey={{ id: survey.id, slug: survey.slug, title: survey.title, purpose: survey.purpose, closesAt: survey.closesAt ? survey.closesAt.toISOString() : null }}
          questions={questions.map((question) => ({ id: question.id, prompt: question.prompt, type: question.type, options: question.options, required: question.required }))}
        />
      </div>
    </div>
  );
}
