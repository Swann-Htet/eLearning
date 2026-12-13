import mongoose, { Schema, models, model, type Model } from "mongoose";

export const ROLES = ["admin", "lecturer", "student"] as const;
export type Role = (typeof ROLES)[number];

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, default: "student", index: true },
  },
  { timestamps: true },
);

const courseSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    lecturer: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    published: { type: Boolean, default: false, index: true },
    institution: { type: String, default: "" },
  },
  { timestamps: true },
);

const enrollmentSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    completedAt: { type: Date },
  },
  { timestamps: true },
);
enrollmentSchema.index({ student: 1, course: 1 }, { unique: true });

const moduleSchema = new Schema(
  {
    course: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    title: { type: String, required: true, trim: true },
    order: { type: Number, required: true },
    required: { type: Boolean, default: true },
    // Which materials must be viewed before the quiz can be attempted.
    requireSlides: { type: Boolean, default: false },
    requireVideo: { type: Boolean, default: false },
  },
  { timestamps: true },
);
moduleSchema.index({ course: 1, order: 1 });

const materialSchema = new Schema(
  {
    module: { type: Schema.Types.ObjectId, ref: "Module", required: true, index: true },
    kind: { type: String, enum: ["pdf", "youtube", "gdrive"], required: true },
    title: { type: String, default: "" },
    url: { type: String, required: true }, // PDF file URL or normalized embed URL
  },
  { timestamps: true },
);

const questionSchema = new Schema(
  {
    type: { type: String, enum: ["single", "multiple", "truefalse"], default: "single" },
    text: { type: String, required: true },
    options: { type: [String], validate: (v: string[]) => v.length >= 2 },
    correct: { type: [Number], default: [] }, // indices of correct options
    correctIndex: { type: Number }, // legacy (pre question-types)
    points: { type: Number, default: 1, min: 0 },
  },
  { _id: true },
);

const quizSchema = new Schema(
  {
    module: { type: Schema.Types.ObjectId, ref: "Module", required: true, unique: true },
    passingScore: { type: Number, default: 70, min: 0, max: 100 },
    maxAttempts: { type: Number, default: 0 }, // 0 = unlimited
    drawCount: { type: Number, default: 0 }, // questions shown per attempt, 0 = all
    shuffle: { type: Boolean, default: true }, // random selection + order
    shuffleOptions: { type: Boolean, default: true }, // random A/B/C answer order
    maxTabSwitches: { type: Number, default: 3 }, // warnings before auto-submit, 0 = off
    questions: [questionSchema],
  },
  { timestamps: true },
);

const quizAttemptSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    quiz: { type: Schema.Types.ObjectId, ref: "Quiz", required: true },
    module: { type: Schema.Types.ObjectId, ref: "Module", required: true },
    course: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    attemptNumber: { type: Number, required: true },
    status: { type: String, enum: ["in_progress", "submitted"], default: "in_progress" },
    questionIds: [{ type: Schema.Types.ObjectId }], // the questions drawn for this attempt
    optionOrders: { type: [[Number]], default: [] }, // shuffled option index map per question
    answers: { type: Schema.Types.Mixed, default: [] }, // number[][] aligned with questionIds
    earnedPoints: { type: Number, default: 0 },
    totalPoints: { type: Number, default: 0 },
    score: { type: Number, default: 0 }, // percent
    passed: { type: Boolean, default: false },
    tabSwitches: { type: Number, default: 0 },
    autoSubmitted: { type: Boolean, default: false },
    submittedAt: Date,
  },
  { timestamps: true },
);
quizAttemptSchema.index({ student: 1, quiz: 1 });

const moduleProgressSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    module: { type: Schema.Types.ObjectId, ref: "Module", required: true },
    course: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    viewedSlides: { type: Boolean, default: false },
    viewedVideo: { type: Boolean, default: false },
    bestScore: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    passedAt: Date,
  },
  { timestamps: true },
);
moduleProgressSchema.index({ student: 1, module: 1 }, { unique: true });

const certificateSchema = new Schema(
  {
    certificateId: { type: String, required: true, unique: true },
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    studentName: String,
    courseTitle: String,
    lecturerName: String,
    institution: String,
    completedAt: { type: Date, required: true },
  },
  { timestamps: true },
);
certificateSchema.index({ student: 1, course: 1 }, { unique: true });

/* eslint-disable @typescript-eslint/no-explicit-any */
// Loosely typed on purpose: full schema inference made `tsc` run out of memory.
function get(name: string, schema: Schema): Model<any> {
  if (process.env.NODE_ENV !== "production" && models[name]) {
    mongoose.deleteModel(name);
  }
  return (models[name] as Model<any>) || model<any>(name, schema);
}

export const User = get("User", userSchema);
export const Course = get("Course", courseSchema);
export const Enrollment = get("Enrollment", enrollmentSchema);
export const Module = get("Module", moduleSchema);
export const Material = get("Material", materialSchema);
export const Quiz = get("Quiz", quizSchema);
export const QuizAttempt = get("QuizAttempt", quizAttemptSchema);
export const ModuleProgress = get("ModuleProgress", moduleProgressSchema);
export const Certificate = get("Certificate", certificateSchema);
