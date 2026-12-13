import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft, ArrowRight, Award, Check, CheckCircle2, ClipboardCheck, Download, ExternalLink, FileText, Flag, Lock,
  PlayCircle, RotateCcw, ShieldAlert, Shuffle, Target, XCircle,
} from "lucide-react";
import { connectDB } from "@/lib/db";
import { Certificate, Course, Enrollment, Material, Quiz, QuizAttempt } from "@/lib/models";
import { requireRole } from "@/lib/auth";
import { getCourseState } from "@/lib/progress";
import { normalizePdf, openLink } from "@/lib/video";
import { endModuleOrCourse, markViewed, startQuiz } from "../../../actions/student";

export default async function CoursePage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string; ended?: string }> }) {
  const { id } = await params;
  const { m: mParam, ended } = await searchParams;
  const s = await requireRole("student");
  await connectDB();
  const course = await Course.findById(id).lean().catch(() => null);
  if (!course || !(await Enrollment.exists({ student: s.userId, course: id }))) notFound();

  const { states, completed, percent } = await getCourseState(s.userId, id);
  const cert = completed ? await Certificate.findOne({ student: s.userId, course: id }).lean() : null;

  const unlocked = states.filter((x) => !x.locked);
  const active =
    unlocked.find((x) => String(x.module._id) === mParam) ?? unlocked.find((x) => !x.passed) ?? unlocked[0];
  const m = active?.module;

  // Sidebar sub-items: only for unlocked modules (content never sent for locked ones).
  const unlockedIds = unlocked.map((x) => x.module._id);
  const [allMats, allQuizzes] = await Promise.all([
    Material.find({ module: { $in: unlockedIds } }).lean(),
    Quiz.find({ module: { $in: unlockedIds } }, { module: 1, questions: { _id: 1 } }).lean(),
  ]);
  const quiz = m ? await Quiz.findOne({ module: m._id }, { "questions.correct": 0, "questions.correctIndex": 0 }).lean() : null;
  const attempts = m
    ? await QuizAttempt.find({ student: s.userId, module: m._id }).sort({ attemptNumber: -1 }).lean()
    : [];
  const mats = m ? allMats.filter((x) => String(x.module) === String(m._id)) : [];
  const pdfs = mats.filter((x) => x.kind === "pdf");
  const vids = mats.filter((x) => x.kind !== "pdf");
  const p = active?.progress;
  const missing = !m ? null
    : m.requireSlides && !p?.viewedSlides ? "View the slides and mark them as viewed to unlock the quiz."
    : m.requireVideo && !p?.viewedVideo ? "Watch the video and mark it as watched to unlock the quiz." : null;
  const submitted = attempts.filter((a) => a.status === "submitted");
  const open = attempts.find((a) => a.status === "in_progress");
  const attemptsLeft = quiz && quiz.maxAttempts > 0 ? Math.max(0, quiz.maxAttempts - attempts.length) : null;
  const shown = quiz ? (quiz.drawCount > 0 ? Math.min(quiz.drawCount, quiz.questions.length) : quiz.questions.length) : 0;
  const passedCount = states.filter((x) => x.passed).length;
  const activeIdx = active ? states.indexOf(active) : -1;
  const isLastModule = activeIdx >= 0 && activeIdx === states.length - 1;
  const hasQuiz = !!quiz && quiz.questions.length > 0;
  const canEndOrContinue =
    !!m && !missing && (!hasQuiz || !!active?.passed);

  return (
    <div>
      <div className="bg-ink text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-6 px-4 py-6 sm:px-6">
          <div>
            <Link href="/student" className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white"><ArrowLeft size={14} /> My learning</Link>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">{course.title}</h1>
          </div>
          <div className="w-full max-w-xs text-xs">
            <div className="flex justify-between text-slate-300">
              <span>{passedCount} of {states.length} modules complete</span><b className="text-white">{percent}%</b>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-brand-500" style={{ width: `${percent}%` }} /></div>
            {cert && (
              <a href={`/api/certificates/${cert.certificateId}`} className="mt-2 flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-100">
                <Award size={14} /> Certified — download certificate
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-5">
          {m ? (
            <>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-brand-600">Module {states.indexOf(active!) + 1}</p>
                <h2 className="text-xl font-bold tracking-tight">{m.title}</h2>
              </div>

              {pdfs.map((x) => {
                const src = normalizePdf(x.url) ?? x.url;
                return (
                  <div key={String(x._id)} id={`m-${x._id}`} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <iframe src={src} className="h-[32rem] w-full bg-slate-100" allow="autoplay" />
                    <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
                      <div className="flex items-center gap-2 text-sm font-medium"><FileText size={16} className="text-rose-500" /> {x.title || "Lesson PDF"}</div>
                      <a className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline" href={openLink(src)} target="_blank">Open <ExternalLink size={14} /></a>
                    </div>
                  </div>
                );
              })}
              {pdfs.length > 0 && (
                p?.viewedSlides
                  ? <p className="flex items-center gap-1.5 text-sm text-emerald-700"><CheckCircle2 size={16} /> Slides viewed</p>
                  : <form action={markViewed.bind(null, String(m._id), "slides")}><button className="btn-secondary"><Check size={16} /> Mark slides as viewed</button></form>
              )}

              {vids.map((x) => (
                <div key={String(x._id)} id={`m-${x._id}`} className="overflow-hidden rounded-2xl border border-slate-200 bg-black shadow-sm">
                  <iframe src={x.url} className="aspect-video w-full" allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
                </div>
              ))}
              {vids.length > 0 && (
                p?.viewedVideo
                  ? <p className="flex items-center gap-1.5 text-sm text-emerald-700"><CheckCircle2 size={16} /> Video watched</p>
                  : <form action={markViewed.bind(null, String(m._id), "video")}><button className="btn-secondary"><Check size={16} /> Mark video as watched</button></form>
              )}

              {quiz && quiz.questions.length > 0 && (
                <div id="quiz" className="card space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><ClipboardCheck size={22} /></span>
                      <div>
                        <h3 className="font-semibold">Module quiz</h3>
                        <p className="muted">{active?.passed ? "Passed" : "Pass this quiz to unlock the next module"}{p?.bestScore ? ` · best ${p.bestScore}%` : ""}</p>
                      </div>
                    </div>
                    {active?.passed && <span className="badge bg-emerald-50 text-emerald-700"><CheckCircle2 size={13} /> Passed</span>}
                  </div>

                  <div className="grid gap-2 text-sm sm:grid-cols-4">
                    <Info icon={ClipboardCheck} label="Questions" value={String(shown)} />
                    <Info icon={Target} label="Passing score" value={`${quiz.passingScore}%`} />
                    <Info icon={RotateCcw} label="Attempts left" value={attemptsLeft === null ? "Unlimited" : String(attemptsLeft)} />
                    <Info icon={ShieldAlert} label="Tab warnings" value={quiz.maxTabSwitches > 0 ? String(quiz.maxTabSwitches) : "Off"} />
                  </div>
                  {(quiz.shuffle || (quiz.shuffleOptions ?? true)) && (
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Shuffle size={13} />
                      {quiz.shuffle && (quiz.shuffleOptions ?? true)
                        ? "Questions and answer choices (A, B, C...) are randomized for each attempt."
                        : quiz.shuffle
                          ? "Questions are randomly selected for each attempt."
                          : "Answer choices (A, B, C...) are randomized for each attempt."}
                    </p>
                  )}
                  {quiz.maxTabSwitches > 0 && (
                    <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      <ShieldAlert size={14} className="mt-0.5 shrink-0" />
                      Leaving the quiz tab or window counts as a warning. After {quiz.maxTabSwitches} warnings your quiz is submitted automatically.
                    </p>
                  )}
                  {missing && <p className="flex items-center gap-1.5 text-sm text-amber-700"><Lock size={15} /> {missing}</p>}

                  <form action={startQuiz.bind(null, String(m._id))}>
                    <button className="btn" disabled={!!missing || (attemptsLeft === 0 && !open)}>
                      {open ? "Resume quiz" : submitted.length ? <><RotateCcw size={16} /> Retake quiz</> : "Start quiz"}
                    </button>
                  </form>

                  {submitted.length > 0 && (
                    <div className="border-t border-slate-100 pt-3">
                      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Attempt history</p>
                      <ul className="space-y-1.5 text-sm">
                        {submitted.map((a) => (
                          <li key={String(a._id)} className="flex items-center gap-2">
                            {a.passed ? <CheckCircle2 size={15} className="text-emerald-600" /> : <XCircle size={15} className="text-red-500" />}
                            <span>Attempt {a.attemptNumber}</span>
                            <span className="font-medium">{a.score}%</span>
                            <span className="text-slate-500">({a.earnedPoints}/{a.totalPoints} pts)</span>
                            {a.autoSubmitted && <span className="badge bg-red-50 text-red-700">Auto-submitted</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
              {mats.length === 0 && !quiz && <div className="card muted">No content in this module yet.</div>}

              {cert && (
                <div className="card flex flex-wrap items-center justify-between gap-4 border-emerald-200 bg-emerald-50/70">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
                      <Award size={22} />
                    </span>
                    <div>
                      <div className="font-semibold text-emerald-950">
                        {ended ? "Course ended — Certificate earned!" : "Certificate earned"}
                      </div>
                      <div className="text-xs text-emerald-800">Certificate ID: {cert.certificateId}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/verify/${cert.certificateId}`} className="btn-secondary">
                      Verify
                    </Link>
                    <a href={`/api/certificates/${cert.certificateId}`} className="btn">
                      <Download size={16} /> Download PDF
                    </a>
                  </div>
                </div>
              )}

              <div className="card flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-semibold">
                    {isLastModule ? "End course" : "Continue to next module"}
                  </div>
                  <p className="muted">
                    {isLastModule
                      ? canEndOrContinue
                        ? "Finish this module to complete the course and claim your certificate."
                        : hasQuiz
                          ? "Finish and pass the quiz above before ending the course."
                          : "Complete the required materials above before ending the course."
                      : canEndOrContinue
                        ? "Mark this module complete and open the next module."
                        : hasQuiz
                          ? "Pass the quiz above to unlock the next module."
                          : "Complete the required materials above to continue."}
                  </p>
                </div>
                <form action={endModuleOrCourse.bind(null, String(m._id))}>
                  <button className="btn" disabled={!canEndOrContinue}>
                    {isLastModule ? (
                      <>
                        <Flag size={16} /> {cert ? "Finish & view certificate" : "End course"}
                      </>
                    ) : (
                      <>
                        Next module <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="card muted">No modules yet.</div>
          )}
        </div>

        <aside className="h-fit overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:sticky lg:top-20">
          <div className="flex items-center justify-between bg-ink px-4 py-3 text-white">
            <span className="text-sm font-semibold">Course content</span>
            <span className="text-xs text-slate-300">{passedCount}/{states.length} modules</span>
          </div>
          {states.map((st, i) => {
            const mid = String(st.module._id);
            const isActive = active && mid === String(active.module._id);
            const subMats = allMats.filter((x) => String(x.module) === mid);
            const hasQuiz = allQuizzes.some((q) => String(q.module) === mid && q.questions.length > 0);
            const head = (
              <div className={`flex items-center gap-3 px-4 py-3 ${isActive ? "bg-brand-50/70" : "hover:bg-slate-50"}`}>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${st.passed ? "bg-emerald-600 text-white" : st.locked ? "bg-slate-100 text-slate-400" : "border border-slate-300 text-slate-500"}`}>
                  {st.passed ? <Check size={15} /> : st.locked ? <Lock size={13} /> : <span className="text-xs font-semibold">{i + 1}</span>}
                </span>
                <div className="min-w-0">
                  <div className={`truncate text-sm font-medium ${st.locked ? "text-slate-400" : ""}`}>Module {i + 1}: {st.module.title}</div>
                  <div className="text-xs text-slate-500">{st.locked ? "Locked" : st.passed ? "Completed" : "In progress"}</div>
                </div>
              </div>
            );
            return (
              <div key={mid} className="border-t border-slate-100">
                {st.locked ? head : <Link href={`?m=${mid}`}>{head}</Link>}
                {isActive && (subMats.length > 0 || hasQuiz) && (
                  <ul className="pb-2">
                    {subMats.map((x) => (
                      <li key={String(x._id)}>
                        <a href={`#m-${x._id}`} className="flex items-center gap-3 border-l-2 border-brand-600 py-2 pl-[2.6rem] pr-4 text-sm text-slate-700 hover:bg-slate-50">
                          {x.kind === "pdf" ? <FileText size={15} className="text-rose-500" /> : <PlayCircle size={15} className="text-brand-600" />}
                          <span className="truncate">{x.title || (x.kind === "pdf" ? "Lesson PDF" : "Video lesson")}</span>
                        </a>
                      </li>
                    ))}
                    {hasQuiz && (
                      <li>
                        <a href="#quiz" className="flex items-center gap-3 border-l-2 border-brand-600 py-2 pl-[2.6rem] pr-4 text-sm text-slate-700 hover:bg-slate-50">
                          <ClipboardCheck size={15} className="text-amber-600" /> Quiz
                        </a>
                      </li>
                    )}
                  </ul>
                )}
              </div>
            );
          })}
        </aside>
      </div>
    </div>
  );
}

function Info({ icon: Icon, label, value }: { icon: typeof Target; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2">
      <div className="flex items-center gap-1.5 text-xs text-slate-500"><Icon size={13} /> {label}</div>
      <div className="mt-0.5 font-semibold">{value}</div>
    </div>
  );
}
