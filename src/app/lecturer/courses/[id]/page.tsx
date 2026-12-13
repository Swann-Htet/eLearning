import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowDown, ArrowLeft, ArrowUp, ChevronDown, ClipboardList, Eye, EyeOff,
  FileText, Layers, PlayCircle, Plus, Trash2, UserPlus, Users, UserX,
} from "lucide-react";
import { connectDB } from "@/lib/db";
import {
  Course, Enrollment, Material, Module, ModuleProgress, Quiz, QuizAttempt, User,
} from "@/lib/models";
import { requireRole } from "@/lib/auth";
import { correctOf, pointsOf, type StoredQuestion } from "@/lib/quiz";
import {
  addModule, addPdf, addQuestion, addStudent, addVideo, deleteMaterial, deleteModule,
  moveModule, removeStudent, togglePublish,
} from "../../../actions/lecturer";
import QuestionForm from "./question-form";
import QuestionItem from "./question-item";
import QuizSettingsForm from "./quiz-settings-form";

export default async function ManageCourse({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireRole("lecturer", "admin");
  await connectDB();
  const course = await Course.findById(id).lean().catch(() => null);
  if (!course || (s.role !== "admin" && String(course.lecturer) !== s.userId)) notFound();

  const mods = await Module.find({ course: id }).sort({ order: 1 }).lean();
  const modIds = mods.map((m) => m._id);
  const [materials, quizzes, enrollments, progress, attempts] = await Promise.all([
    Material.find({ module: { $in: modIds } }).lean(),
    Quiz.find({ module: { $in: modIds } }).lean(),
    Enrollment.find({ course: id }).lean(),
    ModuleProgress.find({ course: id }).lean(),
    QuizAttempt.find({ course: id, status: { $ne: "in_progress" } }).lean(),
  ]);
  const students = await User.find({ _id: { $in: enrollments.map((e) => e.student) } }).lean();
  const required = mods.filter((m) => m.required).length;

  return (
    <div className="page space-y-6">
      <Link href="/lecturer" className="btn-ghost -ml-2"><ArrowLeft size={16} /> All courses</Link>

      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{course.title}</h1>
            <span className={`badge ${course.published ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
              {course.published ? "Published" : "Draft"}
            </span>
          </div>
          <p className="muted mt-1">{mods.length} modules · {students.length} students</p>
        </div>
        <form action={togglePublish.bind(null, id)}>
          <button className={course.published ? "btn-secondary" : "btn"}>
            {course.published ? <><EyeOff size={16} /> Unpublish</> : <><Eye size={16} /> Publish</>}
          </button>
        </form>
      </div>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-semibold"><Layers size={18} /> Modules</h2>
        {mods.map((m, i) => {
          const mid = String(m._id);
          const quiz = quizzes.find((q) => String(q.module) === mid);
          const questions = (quiz?.questions ?? []) as StoredQuestion[];
          const poolPoints = questions.reduce((a, q) => a + pointsOf(q), 0);
          const mats = materials.filter((x) => String(x.module) === mid);
          return (
            <details key={mid} className="card group p-0" open={i === mods.length - 1}>
              <summary className="flex cursor-pointer list-none items-center gap-3 p-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-sm font-semibold text-brand-700">{i + 1}</span>
                <div className="flex-1">
                  <div className="font-medium">{m.title}</div>
                  <div className="muted">{mats.length} materials · {questions.length} questions in bank</div>
                </div>
                <ChevronDown size={18} className="text-slate-400 transition group-open:rotate-180" />
              </summary>

              <div className="space-y-6 border-t border-slate-100 p-5">
                <div className="flex justify-end gap-1">
                  <form action={moveModule.bind(null, mid, -1)}><button className="btn-icon" title="Move up" disabled={i === 0}><ArrowUp size={16} /></button></form>
                  <form action={moveModule.bind(null, mid, 1)}><button className="btn-icon" title="Move down" disabled={i === mods.length - 1}><ArrowDown size={16} /></button></form>
                  <form action={deleteModule.bind(null, mid)}><button className="btn-danger" title="Delete module"><Trash2 size={16} /></button></form>
                </div>

                {/* Materials */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-700">Learning materials</h3>
                  {mats.length > 0 && (
                    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {mats.map((x) => (
                        <li key={String(x._id)} className="flex items-center gap-3 px-3 py-2 text-sm">
                          {x.kind === "pdf" ? <FileText size={16} className="text-rose-500" /> : <PlayCircle size={16} className="text-brand-600" />}
                          <a className="flex-1 truncate hover:underline" href={x.url} target="_blank">{x.title || x.url}</a>
                          <span className="badge bg-slate-100 text-slate-600">{x.kind === "pdf" ? "PDF" : x.kind === "youtube" ? "YouTube" : "Drive"}</span>
                          <form action={deleteMaterial.bind(null, String(x._id))}><button className="btn-danger" title="Remove"><Trash2 size={15} /></button></form>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="grid gap-3 md:grid-cols-2">
                    <form action={addPdf.bind(null, mid)} className="space-y-2 rounded-xl border border-slate-200 p-3">
                      <div className="flex items-center gap-2 text-sm font-medium"><FileText size={16} className="text-rose-500" /> PDF slides</div>
                      <input className="input" name="title" placeholder="Title (optional)" />
                      <input className="input" name="url" placeholder="Google Drive link or https PDF URL" required />
                      <button className="btn-secondary w-full"><Plus size={15} /> Add PDF</button>
                    </form>
                    <form action={addVideo.bind(null, mid)} className="space-y-2 rounded-xl border border-slate-200 p-3">
                      <div className="flex items-center gap-2 text-sm font-medium"><PlayCircle size={16} className="text-brand-600" /> Video lesson</div>
                      <input className="input" name="title" placeholder="Title (optional)" />
                      <input className="input" name="url" placeholder="YouTube or Google Drive link" required />
                      <button className="btn-secondary w-full"><Plus size={15} /> Add video</button>
                    </form>
                  </div>
                </div>

                {/* Quiz */}
                <div className="space-y-3">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700"><ClipboardList size={16} /> Quiz</h3>
                  <QuizSettingsForm
                    key={`${mid}-${quiz?.passingScore ?? 70}-${quiz?.drawCount ?? 0}-${quiz?.maxAttempts ?? 0}-${quiz?.maxTabSwitches ?? 3}-${quiz?.shuffle ?? true}-${quiz?.shuffleOptions ?? true}`}
                    moduleId={mid}
                    passingScore={quiz?.passingScore ?? 70}
                    drawCount={quiz?.drawCount ?? 0}
                    maxAttempts={quiz?.maxAttempts ?? 0}
                    maxTabSwitches={quiz?.maxTabSwitches ?? 3}
                    shuffle={quiz?.shuffle ?? true}
                    shuffleOptions={quiz?.shuffleOptions ?? true}
                    bankCount={questions.length}
                  />

                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">Question bank ({questions.length})</span>
                    <span className="muted">{poolPoints} total points</span>
                  </div>
                  <ol className="space-y-2">
                    {questions.map((q, qi) => (
                      <QuestionItem
                        key={String(q._id)}
                        moduleId={mid}
                        questionId={String(q._id)}
                        index={qi}
                        type={q.type ?? "single"}
                        text={q.text}
                        options={q.options}
                        correct={correctOf(q)}
                        points={pointsOf(q)}
                      />
                    ))}
                  </ol>
                  <QuestionForm action={addQuestion.bind(null, mid)} />
                </div>
              </div>
            </details>
          );
        })}

        <form action={addModule.bind(null, id)} className="card flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <label className="label">New module</label>
            <input className="input" name="title" placeholder="Module title" required />
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="requireSlides" className="h-4 w-4 accent-brand-600" /> Require slides before quiz</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="requireVideo" className="h-4 w-4 accent-brand-600" /> Require video before quiz</label>
          <button className="btn"><Plus size={16} /> Add module</button>
        </form>
      </section>

      <section className="card space-y-4">
        <h2 className="flex items-center gap-2 font-semibold"><Users size={18} /> Students ({students.length})</h2>
        <form action={addStudent.bind(null, id)} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <input className="input" name="name" placeholder="Full name" required />
          <input className="input" name="email" type="email" placeholder="Email" required />
          <input className="input" name="password" type="text" placeholder="Password (new accounts)" />
          <button className="btn"><UserPlus size={16} /> Add &amp; enrol</button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2 font-medium">Student</th><th className="font-medium">Modules passed</th>
                <th className="font-medium">Best scores</th><th className="font-medium">Attempts</th><th className="font-medium">Status</th><th />
              </tr>
            </thead>
            <tbody>
              {students.map((st) => {
                const sid = String(st._id);
                const e = enrollments.find((x) => String(x.student) === sid);
                const p = progress.filter((x) => String(x.student) === sid);
                return (
                  <tr key={sid} className="border-b border-slate-100 last:border-0">
                    <td className="py-3"><div className="font-medium">{st.name}</div><div className="text-xs text-slate-500">{st.email}</div></td>
                    <td>{p.filter((x) => x.passed).length} / {required}</td>
                    <td>{p.map((x) => `${x.bestScore}%`).join(", ") || "—"}</td>
                    <td>{attempts.filter((a) => String(a.student) === sid).length}</td>
                    <td>
                      <span className={`badge ${e?.completedAt ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                        {e?.completedAt ? "Completed" : "In progress"}
                      </span>
                    </td>
                    <td className="text-right">
                      <form action={removeStudent.bind(null, id, sid)}><button className="btn-danger" title="Remove from course"><UserX size={15} /></button></form>
                    </td>
                  </tr>
                );
              })}
              {students.length === 0 && <tr><td colSpan={6} className="muted py-6 text-center">No students enrolled yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
