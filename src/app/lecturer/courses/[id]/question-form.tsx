"use client";

import { useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, Circle, Plus, Save, Square, SquareCheck, X } from "lucide-react";
import type { QuestionInput } from "../../../actions/lecturer";

type QType = QuestionInput["type"];

export default function QuestionForm({
  action,
  initial,
  onDone,
  onCancel,
}: {
  action: (input: QuestionInput) => Promise<{ error?: string }>;
  initial?: QuestionInput;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const [type, setType] = useState<QType>(initial?.type ?? "single");
  const [text, setText] = useState(initial?.text ?? "");
  const [points, setPoints] = useState(initial?.points ?? 1);
  const [options, setOptions] = useState<string[]>(
    initial?.options.length ? initial.options : ["", "", "", ""],
  );
  const [correct, setCorrect] = useState<number[]>(initial?.correct ?? []);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const opts = type === "truefalse" ? ["True", "False"] : options;

  function toggle(i: number) {
    if (type === "multiple") setCorrect((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i]));
    else setCorrect([i]);
  }
  function changeType(t: QType) {
    setType(t);
    setCorrect((c) => (t === "multiple" ? c : t === "truefalse" ? c.filter((x) => x < 2).slice(0, 1) : c.slice(0, 1)));
  }
  function submit() {
    setError(null);
    start(async () => {
      const res = await action({ type, text, points, options: opts, correct });
      if (res.error) return setError(res.error);
      if (initial) {
        onDone?.();
      } else {
        setText("");
        setOptions(["", "", "", ""]);
        setCorrect([]);
      }
    });
  }

  return (
    <div className="space-y-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label">Question type</label>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm">
            {(["single", "multiple", "truefalse"] as const).map((t) => (
              <button
                key={t} type="button" onClick={() => changeType(t)}
                className={`rounded-md px-3 py-1.5 font-medium transition ${type === t ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                {t === "single" ? "Single choice" : t === "multiple" ? "Multiple choice" : "True / False"}
              </button>
            ))}
          </div>
        </div>
        <div className="w-24">
          <label className="label">Points</label>
          <input className="input" type="number" min={0} step="0.5" value={points} onChange={(e) => setPoints(Number(e.target.value))} />
        </div>
      </div>

      <div>
        <label className="label">Question</label>
        <textarea className="input" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type the question..." />
      </div>

      <div className="space-y-2">
        <label className="label">
          Options — click the icon to mark {type === "multiple" ? "all correct answers" : "the correct answer"}
        </label>
        {opts.map((o, i) => {
          const on = correct.includes(i);
          const Icon = type === "multiple" ? (on ? SquareCheck : Square) : on ? CheckCircle2 : Circle;
          return (
            <div key={i} className="flex items-center gap-2">
              <button type="button" onClick={() => toggle(i)} className={on ? "text-emerald-600" : "text-slate-400 hover:text-slate-600"} aria-label="Mark correct">
                <Icon size={20} />
              </button>
              {type === "truefalse" ? (
                <div className={`input ${on ? "border-emerald-400 bg-emerald-50" : ""}`}>{o}</div>
              ) : (
                <>
                  <input
                    className={`input ${on ? "border-emerald-400 bg-emerald-50" : ""}`} value={o} placeholder={`Option ${i + 1}`}
                    onChange={(e) => setOptions((arr) => arr.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                  {options.length > 2 && (
                    <button
                      type="button" className="btn-danger" aria-label="Remove option"
                      onClick={() => {
                        setOptions((arr) => arr.filter((_, j) => j !== i));
                        setCorrect((c) => c.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x)));
                      }}
                    ><X size={16} /></button>
                  )}
                </>
              )}
            </div>
          );
        })}
        {type !== "truefalse" && options.length < 8 && (
          <button type="button" className="btn-ghost" onClick={() => setOptions((a) => [...a, ""])}><Plus size={15} /> Add option</button>
        )}
      </div>

      {error && <p className="flex items-center gap-1.5 text-sm text-red-600"><AlertCircle size={15} />{error}</p>}
      <div className="flex items-center gap-2">
        <button type="button" className="btn" disabled={pending} onClick={submit}>
          {initial ? <><Save size={16} /> Save question</> : <><Plus size={16} /> Add question</>}
        </button>
        {onCancel && (
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
