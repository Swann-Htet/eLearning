"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle, ArrowLeft, Award, Check, CheckCircle2, Circle, Flag, Send, ShieldAlert,
  Square, SquareCheck, XCircle,
} from "lucide-react";
import { endModuleOrCourse, reportTabSwitch, submitAttempt, type SubmitResult } from "@/app/actions/student";
import { TYPE_LABEL, type QuestionType } from "@/lib/quiz";

export type ClientQuestion = {
  id: string;
  type: QuestionType;
  text: string;
  options: string[];
  points: number;
};

type Props = {
  attemptId: string;
  courseId: string;
  moduleId: string;
  moduleTitle: string;
  attemptNumber: number;
  passingScore: number;
  maxTabSwitches: number;
  initialTabSwitches: number;
  isLastModule: boolean;
  questions: ClientQuestion[];
  initialResult?: SubmitResult;
};

export default function QuizRunner({
  attemptId,
  courseId,
  moduleId,
  moduleTitle,
  attemptNumber,
  passingScore,
  maxTabSwitches,
  initialTabSwitches,
  isLastModule,
  questions,
  initialResult,
}: Props) {
  const [answers, setAnswers] = useState<number[][]>(() => questions.map(() => []));
  const [warnings, setWarnings] = useState(initialTabSwitches);
  const [warningModal, setWarningModal] = useState<string | null>(null);
  const [result, setResult] = useState<SubmitResult | undefined>(initialResult);
  const [pending, startTransition] = useTransition();

  const answersRef = useRef(answers);
  const lockedRef = useRef(!!initialResult);
  const lastEventRef = useRef(0);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const totalPoints = questions.reduce((sum, q) => sum + q.points, 0);
  const answeredCount = answers.filter((a) => a.length > 0).length;

  const handleSubmit = useCallback(
    (force = false) => {
      if (lockedRef.current && !force) return;
      lockedRef.current = true;
      startTransition(async () => {
        const res = await submitAttempt(attemptId, answersRef.current);
        setResult(res);
      });
    },
    [attemptId],
  );

  useEffect(() => {
    if (result || maxTabSwitches <= 0) return;

    const triggerViolation = async () => {
      if (lockedRef.current) return;
      const now = Date.now();
      // Debounce so blur + visibilitychange firing together count as a single switch.
      if (now - lastEventRef.current < 800) return;
      lastEventRef.current = now;

      try {
        const rep = await reportTabSwitch(attemptId);
        setWarnings(rep.count);
        if (rep.exceeded) {
          setWarningModal("Tab switch limit exceeded. Submitting your quiz automatically.");
          handleSubmit(true);
        } else {
          setWarningModal(
            `Warning ${rep.count} of ${rep.max}: Switching tabs or leaving the quiz window is restricted. Exceeding ${rep.max} warnings will auto-submit your quiz.`,
          );
        }
      } catch {
        // Ignore transient network failures
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") void triggerViolation();
    };
    const onBlur = () => {
      void triggerViolation();
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!lockedRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [attemptId, handleSubmit, maxTabSwitches, result]);

  function selectOption(qIndex: number, optIndex: number, type: QuestionType) {
    if (result || pending) return;
    setAnswers((prev) => {
      const next = prev.map((curr, idx) => {
        if (idx !== qIndex) return curr;
        if (type === "multiple") {
          return curr.includes(optIndex) ? curr.filter((x) => x !== optIndex) : [...curr, optIndex];
        }
        return [optIndex];
      });
      answersRef.current = next;
      return next;
    });
  }

  if (result && result.score !== undefined) {
    return (
      <div className="page max-w-2xl">
        <div className="card space-y-6 p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
            {result.passed ? (
              <CheckCircle2 size={32} className="text-emerald-600" />
            ) : (
              <XCircle size={32} className="text-red-600" />
            )}
          </div>
          <div>
            <span
              className={`badge ${result.passed ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
            >
              {result.passed ? "Quiz passed" : "Not passed"}
            </span>
            <h1 className="mt-3 text-3xl font-bold tracking-tight">{result.score}%</h1>
            <p className="muted mt-1">
              {result.earned} of {result.total} points · Passing score: {result.passingScore ?? passingScore}%
            </p>
          </div>
          {result.autoSubmitted && (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              <ShieldAlert size={18} className="shrink-0" />
              <span>This attempt was auto-submitted because the tab-switch limit was exceeded.</span>
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link href={`/student/courses/${courseId}?m=${moduleId}`} className="btn-secondary">
              <ArrowLeft size={16} /> Back to module
            </Link>
            {result.passed && isLastModule && (
              <form action={endModuleOrCourse.bind(null, moduleId)}>
                <button className="btn">
                  <Flag size={16} /> End course &amp; earn certificate
                </button>
              </form>
            )}
            {result.passed && !isLastModule && (
              <form action={endModuleOrCourse.bind(null, moduleId)}>
                <button className="btn">
                  <Award size={16} /> Continue to next module
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page max-w-4xl space-y-6">
      {/* Top sticky status bar */}
      <div className="sticky top-16 z-30 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/95 px-5 py-3.5 shadow-sm backdrop-blur">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-brand-600">
            Attempt {attemptNumber} · {moduleTitle}
          </p>
          <p className="text-sm font-semibold">
            {answeredCount} of {questions.length} answered · {totalPoints} total pts · Pass at {passingScore}%
          </p>
        </div>
        {maxTabSwitches > 0 && (
          <div
            className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold ${
              warnings === 0
                ? "bg-slate-100 text-slate-700"
                : warnings >= maxTabSwitches
                  ? "bg-red-50 text-red-700"
                  : "bg-amber-50 text-amber-800"
            }`}
          >
            <ShieldAlert size={15} />
            <span>
              Tab warnings: {warnings} / {maxTabSwitches}
            </span>
          </div>
        )}
      </div>

      {/* Warning banner / modal */}
      {warningModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="card w-full max-w-md space-y-4 p-6">
            <div className="flex items-center gap-3 text-amber-600">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50">
                <AlertTriangle size={22} />
              </span>
              <h2 className="text-lg font-bold text-slate-900">Tab switch detected</h2>
            </div>
            <p className="text-sm text-slate-600">{warningModal}</p>
            <button
              type="button"
              className="btn w-full"
              onClick={() => setWarningModal(null)}
            >
              I understand, continue quiz
            </button>
          </div>
        </div>
      )}

      {/* Questions */}
      <div className="space-y-4">
        {questions.map((q, qi) => {
          const selected = answers[qi] ?? [];
          return (
            <section key={q.id} className="card space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-semibold text-brand-700">
                    {qi + 1}
                  </span>
                  <h2 className="font-semibold leading-snug text-slate-900">{q.text}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="badge bg-slate-100 text-slate-700">{TYPE_LABEL[q.type]}</span>
                  <span className="badge bg-amber-50 text-amber-700">{q.points} pt</span>
                </div>
              </div>

              {q.type === "multiple" && (
                <p className="text-xs text-slate-500">Select all that apply.</p>
              )}

              <div className={q.type === "truefalse" ? "grid gap-2.5 sm:grid-cols-2" : "space-y-2"}>
                {q.options.map((opt, oi) => {
                  const active = selected.includes(oi);
                  const Icon =
                    q.type === "multiple"
                      ? active
                        ? SquareCheck
                        : Square
                      : active
                        ? CheckCircle2
                        : Circle;
                  const letter = String.fromCharCode(65 + oi);
                  return (
                    <button
                      key={oi}
                      type="button"
                      onClick={() => selectOption(qi, oi, q.type)}
                      className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                        active
                          ? "border-brand-600 bg-brand-50/70 font-medium text-brand-900"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <Icon
                        size={18}
                        className={active ? "shrink-0 text-brand-600" : "shrink-0 text-slate-400"}
                      />
                      {q.type !== "truefalse" && (
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold ${
                            active ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {letter}
                        </span>
                      )}
                      <span className="flex-1">{opt}</span>
                      {active && <Check size={15} className="text-brand-600" />}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {result?.error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          <XCircle size={16} />
          <span>{result.error}</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-4 pt-2">
        <Link href={`/student/courses/${courseId}?m=${moduleId}`} className="btn-secondary">
          <ArrowLeft size={16} /> Back to course
        </Link>
        <button
          type="button"
          className="btn"
          disabled={pending}
          onClick={() => handleSubmit(false)}
        >
          <Send size={16} /> {pending ? "Submitting..." : "Submit quiz"}
        </button>
      </div>
    </div>
  );
}
