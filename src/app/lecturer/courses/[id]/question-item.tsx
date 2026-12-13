"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Pencil, Square, SquareCheck, Trash2 } from "lucide-react";
import { TYPE_LABEL, type QuestionType } from "@/lib/quiz";
import { deleteQuestion, updateQuestion, type QuestionInput } from "../../../actions/lecturer";
import QuestionForm from "./question-form";

type Props = {
  moduleId: string;
  questionId: string;
  index: number;
  type: QuestionType;
  text: string;
  options: string[];
  correct: number[];
  points: number;
};

export default function QuestionItem({
  moduleId,
  questionId,
  index,
  type,
  text,
  options,
  correct,
  points,
}: Props) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <li className="rounded-xl border border-brand-200 bg-white p-3">
        <QuestionForm
          action={updateQuestion.bind(null, moduleId, questionId) as (input: QuestionInput) => Promise<{ error?: string }>}
          initial={{ type, text, options, correct, points }}
          onDone={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className="rounded-xl border border-slate-200 p-3">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-sm font-semibold text-slate-400">{index + 1}.</span>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{text}</span>
            <span className="badge bg-brand-50 text-brand-700">{TYPE_LABEL[type]}</span>
            <span className="badge bg-amber-50 text-amber-700">{points} pt</span>
            {correct.length === 0 && (
              <span className="badge bg-red-50 text-red-700">
                <AlertTriangle size={12} /> No correct answer set
              </span>
            )}
          </div>
          <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            {options.map((o, oi) => {
              const isCorrect = correct.includes(oi);
              return (
                <li
                  key={oi}
                  className={`flex items-center gap-1.5 ${isCorrect ? "font-medium text-emerald-700" : "text-slate-600"}`}
                >
                  {type === "multiple" ? (
                    isCorrect ? (
                      <SquareCheck size={14} />
                    ) : (
                      <Square size={14} className="text-slate-300" />
                    )
                  ) : isCorrect ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <span className="inline-block h-3.5 w-3.5 rounded-full border border-slate-300" />
                  )}
                  {o}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="btn-icon"
            title="Edit question"
            onClick={() => setEditing(true)}
          >
            <Pencil size={15} />
          </button>
          <form action={deleteQuestion.bind(null, moduleId, questionId)}>
            <button className="btn-danger" title="Delete question">
              <Trash2 size={15} />
            </button>
          </form>
        </div>
      </div>
    </li>
  );
}
