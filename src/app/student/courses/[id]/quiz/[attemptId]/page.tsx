import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { Enrollment, Module, Quiz, QuizAttempt } from "@/lib/models";
import { requireRole } from "@/lib/auth";
import { getCourseState } from "@/lib/progress";
import { pointsOf, type QuestionType, type StoredQuestion } from "@/lib/quiz";
import QuizRunner, { type ClientQuestion } from "./quiz-runner";

export default async function TakeQuizPage({
  params,
}: {
  params: Promise<{ id: string; attemptId: string }>;
}) {
  const { id: courseId, attemptId } = await params;
  const s = await requireRole("student");
  await connectDB();

  const enrolled = await Enrollment.exists({ student: s.userId, course: courseId });
  if (!enrolled) notFound();

  const attempt = await QuizAttempt.findOne({
    _id: attemptId,
    student: s.userId,
    course: courseId,
  })
    .lean()
    .catch(() => null);
  if (!attempt) notFound();

  const [mod, quiz] = await Promise.all([
    Module.findById(attempt.module).lean(),
    Quiz.findById(attempt.quiz).lean(),
  ]);
  if (!mod || !quiz) notFound();

  // Enforce backend module locking even on direct quiz URLs
  const { states } = await getCourseState(s.userId, courseId);
  const stIdx = states.findIndex((x) => String(x.module._id) === String(mod._id));
  const st = stIdx >= 0 ? states[stIdx] : undefined;
  if (!st || st.locked) notFound();
  const isLastModule = stIdx === states.length - 1;

  const byId = new Map((quiz.questions as StoredQuestion[]).map((q) => [String(q._id), q]));
  const orders: number[][] = Array.isArray(attempt.optionOrders) ? attempt.optionOrders : [];
  const clientQuestions: ClientQuestion[] = (attempt.questionIds ?? [])
    .map((qid: unknown) => byId.get(String(qid)))
    .filter((q: StoredQuestion | undefined): q is StoredQuestion => Boolean(q))
    .map((q: StoredQuestion, qi: number) => {
      const order = orders[qi];
      const options =
        Array.isArray(order) && order.length === q.options.length
          ? order.map((idx) => q.options[idx])
          : q.options;
      return {
        id: String(q._id),
        type: (q.type ?? "single") as QuestionType,
        text: q.text,
        options,
        points: pointsOf(q),
      };
    });

  const initialResult =
    attempt.status === "submitted"
      ? {
          score: attempt.score,
          passed: attempt.passed,
          passingScore: quiz.passingScore,
          earned: attempt.earnedPoints,
          total: attempt.totalPoints,
          autoSubmitted: attempt.autoSubmitted,
        }
      : undefined;

  return (
    <QuizRunner
      attemptId={String(attempt._id)}
      courseId={courseId}
      moduleId={String(mod._id)}
      moduleTitle={mod.title}
      attemptNumber={attempt.attemptNumber}
      passingScore={quiz.passingScore}
      maxTabSwitches={quiz.maxTabSwitches ?? 0}
      initialTabSwitches={attempt.tabSwitches ?? 0}
      isLastModule={isLastModule}
      questions={clientQuestions}
      initialResult={initialResult}
    />
  );
}
