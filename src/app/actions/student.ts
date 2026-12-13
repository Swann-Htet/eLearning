"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { Course, Enrollment, Module, ModuleProgress, Quiz, QuizAttempt } from "@/lib/models";
import { requireRole } from "@/lib/auth";
import { finalizeCourseIfComplete, getCourseState } from "@/lib/progress";
import { grade, shuffled, type StoredQuestion } from "@/lib/quiz";

export async function enroll(courseId: string) {
  const s = await requireRole("student");
  await connectDB();
  const course = await Course.findOne({ _id: courseId, published: true });
  if (!course) throw new Error("Course not available");
  await Enrollment.updateOne(
    { student: s.userId, course: courseId },
    { $setOnInsert: { student: s.userId, course: courseId } },
    { upsert: true },
  );
  redirect(`/student/courses/${courseId}`);
}

/** Server-side guard: enrolled + module not locked. Returns the module. */
async function assertAccess(studentId: string, moduleId: string) {
  await connectDB();
  const mod = await Module.findById(moduleId);
  if (!mod) throw new Error("Not found");
  const enrolled = await Enrollment.exists({ student: studentId, course: mod.course });
  if (!enrolled) throw new Error("Not enrolled");
  const { states } = await getCourseState(studentId, String(mod.course));
  const st = states.find((x) => String(x.module._id) === moduleId);
  if (!st || st.locked) throw new Error("Module is locked");
  return mod;
}

export async function markViewed(moduleId: string, kind: "slides" | "video") {
  const s = await requireRole("student");
  const mod = await assertAccess(s.userId, moduleId);
  await ModuleProgress.updateOne(
    { student: s.userId, module: mod._id },
    { $set: kind === "slides" ? { viewedSlides: true } : { viewedVideo: true }, $setOnInsert: { course: mod.course } },
    { upsert: true },
  );
  revalidatePath(`/student/courses/${mod.course}`);
}

/** Start (or resume) an attempt. Questions are drawn randomly on the server. */
export async function startQuiz(moduleId: string) {
  const s = await requireRole("student");
  const mod = await assertAccess(s.userId, moduleId);
  const quiz = await Quiz.findOne({ module: mod._id });
  if (!quiz || quiz.questions.length === 0) throw new Error("Quiz not available");

  const prog = await ModuleProgress.findOne({ student: s.userId, module: mod._id });
  if ((mod.requireSlides && !prog?.viewedSlides) || (mod.requireVideo && !prog?.viewedVideo)) {
    throw new Error("Complete the required slides/video before the quiz");
  }

  const open = await QuizAttempt.findOne({ student: s.userId, quiz: quiz._id, status: "in_progress" });
  if (open) redirect(`/student/courses/${mod.course}/quiz/${open._id}`);

  const prior = await QuizAttempt.countDocuments({ student: s.userId, quiz: quiz._id });
  if (quiz.maxAttempts > 0 && prior >= quiz.maxAttempts) throw new Error("No attempts remaining");

  const pool = quiz.questions as StoredQuestion[];
  const n = quiz.drawCount > 0 ? Math.min(quiz.drawCount, pool.length) : pool.length;
  const picked = (quiz.shuffle ? shuffled(pool) : pool).slice(0, n);
  const shuffleOpts = quiz.shuffleOptions ?? true;
  const optionOrders = picked.map((q) => {
    const indices = q.options.map((_, i) => i);
    return shuffleOpts && q.type !== "truefalse" ? shuffled(indices) : indices;
  });

  const attempt = await QuizAttempt.create({
    student: s.userId, quiz: quiz._id, module: mod._id, course: mod.course,
    attemptNumber: prior + 1, questionIds: picked.map((q) => q._id), optionOrders,
  });
  redirect(`/student/courses/${mod.course}/quiz/${attempt._id}`);
}

async function ownOpenAttempt(studentId: string, attemptId: string) {
  await connectDB();
  const a = await QuizAttempt.findOne({ _id: attemptId, student: studentId });
  if (!a) throw new Error("Attempt not found");
  return a;
}

export type TabReport = { count: number; max: number; exceeded: boolean };

/** Records a tab switch / window blur during an attempt. */
export async function reportTabSwitch(attemptId: string): Promise<TabReport> {
  const s = await requireRole("student");
  const a = await ownOpenAttempt(s.userId, attemptId);
  const quiz = await Quiz.findById(a.quiz).lean();
  const max = quiz?.maxTabSwitches ?? 0;
  if (a.status !== "in_progress") return { count: a.tabSwitches, max, exceeded: true };
  const updated = await QuizAttempt.findOneAndUpdate(
    { _id: a._id, status: "in_progress" },
    { $inc: { tabSwitches: 1 } },
    { new: true },
  );
  const count = updated?.tabSwitches ?? a.tabSwitches;
  return { count, max, exceeded: max > 0 && count > max };
}

export type SubmitResult = {
  error?: string; score?: number; passed?: boolean; passingScore?: number;
  earned?: number; total?: number; autoSubmitted?: boolean;
};

export async function submitAttempt(attemptId: string, answers: number[][]): Promise<SubmitResult> {
  const s = await requireRole("student");
  const a = await ownOpenAttempt(s.userId, attemptId);
  const quiz = await Quiz.findById(a.quiz);
  if (!quiz) return { error: "Quiz not found" };
  if (a.status === "submitted") {
    return { score: a.score, passed: a.passed, passingScore: quiz.passingScore, earned: a.earnedPoints, total: a.totalPoints, autoSubmitted: a.autoSubmitted };
  }

  // Grade only the questions drawn for this attempt, mapping shuffled option indices back to original indices.
  const byId = new Map((quiz.questions as StoredQuestion[]).map((q) => [String(q._id), q]));
  const qs = a.questionIds.map((id: unknown) => byId.get(String(id))).filter(Boolean) as StoredQuestion[];
  const orders: number[][] = Array.isArray(a.optionOrders) ? a.optionOrders : [];
  const clean = qs.map((q, i) => {
    const arr = Array.isArray(answers?.[i]) ? answers[i] : [];
    const order = Array.isArray(orders[i]) && orders[i].length === q.options.length ? orders[i] : null;
    return arr
      .map(Number)
      .filter((n) => Number.isInteger(n) && n >= 0 && n < q.options.length)
      .map((n) => (order ? order[n] : n));
  });
  const { earned, total, score } = grade(qs, clean);
  const passed = score >= quiz.passingScore;
  const autoSubmitted = quiz.maxTabSwitches > 0 && a.tabSwitches > quiz.maxTabSwitches;

  const res = await QuizAttempt.updateOne(
    { _id: a._id, status: "in_progress" },
    { status: "submitted", answers: clean, earnedPoints: earned, totalPoints: total, score, passed, autoSubmitted, submittedAt: new Date() },
  );
  if (res.modifiedCount === 0) return submitAttempt(attemptId, answers); // raced: return stored result

  const prog = await ModuleProgress.findOne({ student: s.userId, module: a.module });
  const update: Record<string, unknown> = { $max: { bestScore: score }, $setOnInsert: { course: a.course } };
  if (passed && !prog?.passed) update.$set = { passed: true, passedAt: new Date() };
  await ModuleProgress.updateOne({ student: s.userId, module: a.module }, update, { upsert: true });
  if (passed) await finalizeCourseIfComplete(s.userId, String(a.course));
  revalidatePath(`/student/courses/${a.course}`);
  return { score, passed, passingScore: quiz.passingScore, earned, total, autoSubmitted };
}

/**
 * Complete the current module (if quiz passed or no quiz) and advance to the next module,
 * or end the course and issue the certificate when on the final module.
 */
export async function endModuleOrCourse(moduleId: string) {
  const s = await requireRole("student");
  const mod = await assertAccess(s.userId, moduleId);
  const prog = await ModuleProgress.findOne({ student: s.userId, module: mod._id });

  if ((mod.requireSlides && !prog?.viewedSlides) || (mod.requireVideo && !prog?.viewedVideo)) {
    throw new Error("Complete the required slides/video first");
  }

  const quiz = await Quiz.findOne({ module: mod._id }).lean();
  const hasQuiz = !!quiz && quiz.questions.length > 0;
  if (hasQuiz) {
    const passedAttempt = await QuizAttempt.exists({
      student: s.userId,
      module: mod._id,
      status: "submitted",
      passed: true,
    });
    if (!prog?.passed && !passedAttempt) {
      throw new Error("Pass the module quiz before ending");
    }
    if (!prog?.passed) {
      await ModuleProgress.updateOne(
        { student: s.userId, module: mod._id },
        { $set: { passed: true, passedAt: new Date() }, $setOnInsert: { course: mod.course } },
        { upsert: true },
      );
    }
  } else if (!prog?.passed) {
    await ModuleProgress.updateOne(
      { student: s.userId, module: mod._id },
      { $set: { passed: true, passedAt: new Date() }, $setOnInsert: { course: mod.course } },
      { upsert: true },
    );
  }

  const { states, completed } = await getCourseState(s.userId, String(mod.course));
  const idx = states.findIndex((x) => String(x.module._id) === moduleId);
  const next = idx >= 0 ? states[idx + 1] : undefined;

  if (next) {
    revalidatePath(`/student/courses/${mod.course}`);
    redirect(`/student/courses/${mod.course}?m=${next.module._id}`);
  }

  if (completed) {
    await finalizeCourseIfComplete(s.userId, String(mod.course));
  }
  revalidatePath(`/student/courses/${mod.course}`);
  redirect(`/student/courses/${mod.course}?m=${mod._id}&ended=1`);
}
