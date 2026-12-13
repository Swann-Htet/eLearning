"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import bcrypt from "bcryptjs";
import { Course, Enrollment, Material, Module, Quiz, User } from "@/lib/models";
import { requireRole } from "@/lib/auth";
import { normalizePdf, normalizeVideo } from "@/lib/video";

/** Load a course and verify the caller owns it (admins may manage any). */
async function ownCourse(courseId: string) {
  const s = await requireRole("lecturer", "admin");
  await connectDB();
  const course = await Course.findById(courseId);
  if (!course || (s.role !== "admin" && String(course.lecturer) !== s.userId)) {
    throw new Error("Forbidden");
  }
  return course;
}
async function ownModule(moduleId: string) {
  await connectDB();
  const mod = await Module.findById(moduleId);
  if (!mod) throw new Error("Not found");
  await ownCourse(String(mod.course));
  return mod;
}

export async function createCourse(fd: FormData) {
  const s = await requireRole("lecturer", "admin");
  const { title, description, institution } = z
    .object({ title: z.string().min(2), description: z.string().default(""), institution: z.string().default("") })
    .parse(Object.fromEntries(fd));
  await connectDB();
  const c = await Course.create({ title, description, institution, lecturer: s.userId });
  redirect(`/lecturer/courses/${c._id}`);
}

/** Lecturer creates (or finds) a student account by email and enrols them. */
export async function addStudent(courseId: string, fd: FormData) {
  await ownCourse(courseId);
  const { name, email, password } = z
    .object({ name: z.string().min(2), email: z.email(), password: z.string().min(8).or(z.literal("")) })
    .parse(Object.fromEntries(fd));
  let user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    if (!password) throw new Error("Password (8+ chars) required for a new student");
    user = await User.create({ name, email, role: "student", passwordHash: await bcrypt.hash(password, 12) });
  } else if (user.role !== "student") {
    throw new Error("That email belongs to a non-student account");
  }
  await Enrollment.updateOne(
    { student: user._id, course: courseId },
    { $setOnInsert: { student: user._id, course: courseId } },
    { upsert: true },
  );
  revalidatePath(`/lecturer/courses/${courseId}`);
}

export async function removeStudent(courseId: string, studentId: string) {
  await ownCourse(courseId);
  await Enrollment.deleteOne({ course: courseId, student: studentId });
  revalidatePath(`/lecturer/courses/${courseId}`);
}

export async function togglePublish(courseId: string) {
  const c = await ownCourse(courseId);
  c.published = !c.published;
  await c.save();
  revalidatePath(`/lecturer/courses/${courseId}`);
}

export async function addModule(courseId: string, fd: FormData) {
  await ownCourse(courseId);
  const title = z.string().min(1).parse(fd.get("title"));
  const last = await Module.findOne({ course: courseId }).sort({ order: -1 });
  await Module.create({
    course: courseId,
    title,
    order: (last?.order ?? 0) + 1,
    requireSlides: fd.get("requireSlides") === "on",
    requireVideo: fd.get("requireVideo") === "on",
  });
  revalidatePath(`/lecturer/courses/${courseId}`);
}

export async function moveModule(moduleId: string, dir: -1 | 1) {
  const m = await ownModule(moduleId);
  const mods = await Module.find({ course: m.course }).sort({ order: 1 });
  const i = mods.findIndex((x) => String(x._id) === moduleId);
  const j = i + dir;
  if (j < 0 || j >= mods.length) return;
  [mods[i], mods[j]] = [mods[j], mods[i]];
  await Promise.all(mods.map((x, idx) => Module.updateOne({ _id: x._id }, { order: idx + 1 })));
  revalidatePath(`/lecturer/courses/${m.course}`);
}

export async function deleteModule(moduleId: string) {
  const m = await ownModule(moduleId);
  await Promise.all([
    Material.deleteMany({ module: m._id }),
    Quiz.deleteOne({ module: m._id }),
    Module.deleteOne({ _id: m._id }),
  ]);
  revalidatePath(`/lecturer/courses/${m.course}`);
}

export async function addVideo(moduleId: string, fd: FormData) {
  const m = await ownModule(moduleId);
  const v = normalizeVideo(String(fd.get("url") ?? ""));
  if (!v) throw new Error("Invalid YouTube or Google Drive link");
  await Material.create({ module: m._id, kind: v.kind, url: v.url, title: String(fd.get("title") ?? "") });
  revalidatePath(`/lecturer/courses/${m.course}`);
}

/** PDF slides: stored in external object storage; we keep URL + metadata. */
export async function addPdf(moduleId: string, fd: FormData) {
  const m = await ownModule(moduleId);
  const url = normalizePdf(String(fd.get("url") ?? ""));
  if (!url) throw new Error("Enter a valid https PDF or Google Drive link");
  await Material.create({ module: m._id, kind: "pdf", url, title: String(fd.get("title") ?? "") });
  revalidatePath(`/lecturer/courses/${m.course}`);
}

export async function deleteMaterial(materialId: string) {
  await connectDB();
  const mat = await Material.findById(materialId);
  if (!mat) return;
  const m = await ownModule(String(mat.module));
  await mat.deleteOne();
  revalidatePath(`/lecturer/courses/${m.course}`);
}

export async function saveQuizSettings(moduleId: string, fd: FormData): Promise<{ error?: string; ok?: boolean }> {
  const m = await ownModule(moduleId);
  const parsed = z
    .object({
      passingScore: z.coerce.number().min(0).max(100),
      maxAttempts: z.coerce.number().int().min(0),
      drawCount: z.coerce.number().int().min(0),
      maxTabSwitches: z.coerce.number().int().min(0),
    })
    .safeParse({
      passingScore: fd.get("passingScore") || 0,
      maxAttempts: fd.get("maxAttempts") || 0,
      drawCount: fd.get("drawCount") || 0,
      maxTabSwitches: fd.get("maxTabSwitches") || 0,
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { passingScore, maxAttempts, drawCount, maxTabSwitches } = parsed.data;
  const shuffle = fd.get("shuffle") === "on";
  const shuffleOptions = fd.get("shuffleOptions") === "on";
  await Quiz.findOneAndUpdate(
    { module: m._id },
    {
      $set: { passingScore, maxAttempts, drawCount, maxTabSwitches, shuffle, shuffleOptions },
      $setOnInsert: { questions: [] },
    },
    { upsert: true },
  );
  revalidatePath(`/lecturer/courses/${m.course}`);
  return { ok: true };
}

const questionInput = z.object({
  type: z.enum(["single", "multiple", "truefalse"]),
  text: z.string().trim().min(1, "Question text is required"),
  points: z.number().min(0).max(1000),
  options: z.array(z.string()),
  correct: z.array(z.number().int()),
});
export type QuestionInput = z.infer<typeof questionInput>;

function normalizeQuestionInput(input: QuestionInput) {
  const parsed = questionInput.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const;
  const { type, text, points } = parsed.data;
  let options = parsed.data.options.map((o) => o.trim());
  let correct = [...new Set(parsed.data.correct)];

  if (type === "truefalse") {
    options = ["True", "False"];
    if (correct.length !== 1 || correct[0] > 1) return { error: "Choose True or False as the answer" } as const;
  } else {
    const keep = options.map((o, i) => (o ? i : -1)).filter((i) => i >= 0);
    correct = correct.filter((c) => keep.includes(c)).map((c) => keep.indexOf(c));
    options = keep.map((i) => options[i]);
    if (options.length < 2) return { error: "Add at least 2 options" } as const;
    if (type === "single" && correct.length !== 1) return { error: "Mark exactly one correct option" } as const;
    if (type === "multiple" && correct.length < 1) return { error: "Mark at least one correct option" } as const;
  }
  return { data: { type, text, options, correct, points } } as const;
}

export async function addQuestion(moduleId: string, input: QuestionInput): Promise<{ error?: string }> {
  const m = await ownModule(moduleId);
  const res = normalizeQuestionInput(input);
  if ("error" in res) return { error: res.error };

  await Quiz.findOneAndUpdate(
    { module: m._id },
    { $push: { questions: res.data } },
    { upsert: true },
  );
  revalidatePath(`/lecturer/courses/${m.course}`);
  return {};
}

export async function updateQuestion(
  moduleId: string,
  questionId: string,
  input: QuestionInput,
): Promise<{ error?: string }> {
  const m = await ownModule(moduleId);
  const res = normalizeQuestionInput(input);
  if ("error" in res) return { error: res.error };

  await Quiz.updateOne(
    { module: m._id, "questions._id": questionId },
    {
      $set: {
        "questions.$.type": res.data.type,
        "questions.$.text": res.data.text,
        "questions.$.options": res.data.options,
        "questions.$.correct": res.data.correct,
        "questions.$.points": res.data.points,
      },
      $unset: { "questions.$.correctIndex": "" },
    },
  );
  revalidatePath(`/lecturer/courses/${m.course}`);
  return {};
}

export async function deleteQuestion(moduleId: string, questionId: string) {
  const m = await ownModule(moduleId);
  await Quiz.updateOne({ module: m._id }, { $pull: { questions: { _id: questionId } } });
  revalidatePath(`/lecturer/courses/${m.course}`);
}
