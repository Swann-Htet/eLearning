import "server-only";
import { randomBytes } from "crypto";
import { Types } from "mongoose";
import {
  Certificate, Course, Enrollment, Module, ModuleProgress, User,
} from "./models";

/** Modules of a course in order, with locked/passed status for a student. */
export async function getCourseState(studentId: string, courseId: string) {
  const mods = await Module.find({ course: courseId }).sort({ order: 1 }).lean();
  const progress = await ModuleProgress.find({ student: studentId, course: courseId }).lean();
  const byModule = new Map(progress.map((p) => [String(p.module), p]));

  let blocked = false; // true once an earlier required module is not passed
  const states = mods.map((m) => {
    const p = byModule.get(String(m._id));
    const passed = !!p?.passed;
    const locked = blocked;
    if (m.required && !passed) blocked = true;
    return { module: m, progress: p ?? null, passed, locked };
  });
  const required = states.filter((s) => s.module.required);
  const completed = required.length > 0 && required.every((s) => s.passed);
  const percent = required.length
    ? Math.round((required.filter((s) => s.passed).length / required.length) * 100)
    : 0;
  return { states, completed, percent };
}

/** Called after a pass: marks enrollment complete and issues certificate. */
export async function finalizeCourseIfComplete(studentId: string, courseId: string) {
  const { completed } = await getCourseState(studentId, courseId);
  if (!completed) return null;
  const existing = await Certificate.findOne({ student: studentId, course: courseId });
  if (existing) return existing;

  const [student, course] = await Promise.all([
    User.findById(studentId).lean(),
    Course.findById(courseId).lean(),
  ]);
  if (!student || !course) return null;
  const lecturer = await User.findById(course.lecturer).lean();
  const completedAt = new Date();
  await Enrollment.updateOne({ student: studentId, course: courseId }, { completedAt });

  try {
    return await Certificate.create({
      certificateId: "CERT-" + randomBytes(6).toString("hex").toUpperCase(),
      student: new Types.ObjectId(studentId),
      course: new Types.ObjectId(courseId),
      studentName: student.name,
      courseTitle: course.title,
      lecturerName: lecturer?.name ?? "",
      institution: course.institution,
      completedAt,
    });
  } catch {
    // unique (student, course) race: return the one that won
    return Certificate.findOne({ student: studentId, course: courseId });
  }
}
