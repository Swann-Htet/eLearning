"use client";

import { useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, Save } from "lucide-react";
import { saveQuizSettings } from "../../../actions/lecturer";

type Props = {
  moduleId: string;
  passingScore: number;
  drawCount: number;
  maxAttempts: number;
  maxTabSwitches: number;
  shuffle: boolean;
  shuffleOptions: boolean;
  bankCount: number;
};

export default function QuizSettingsForm({
  moduleId,
  passingScore,
  drawCount,
  maxAttempts,
  maxTabSwitches,
  shuffle,
  shuffleOptions,
  bankCount,
}: Props) {
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<{ ok?: boolean; error?: string } | null>(null);

  function onSubmit(fd: FormData) {
    setStatus(null);
    startTransition(async () => {
      const res = await saveQuizSettings(moduleId, fd);
      setStatus(res);
    });
  }

  return (
    <form action={onSubmit} className="space-y-3 rounded-xl border border-slate-200 p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label">Passing score (%)</label>
          <input className="input" name="passingScore" type="number" min={0} max={100} defaultValue={passingScore} />
        </div>
        <div>
          <label className="label">Questions shown</label>
          <input className="input" name="drawCount" type="number" min={0} defaultValue={drawCount} />
          <p className="mt-1 text-[11px] text-slate-500">0 = all {bankCount}</p>
        </div>
        <div>
          <label className="label">Max attempts</label>
          <input className="input" name="maxAttempts" type="number" min={0} defaultValue={maxAttempts} />
          <p className="mt-1 text-[11px] text-slate-500">0 = unlimited</p>
        </div>
        <div>
          <label className="label">Tab-switch warnings</label>
          <input className="input" name="maxTabSwitches" type="number" min={0} defaultValue={maxTabSwitches} />
          <p className="mt-1 text-[11px] text-slate-500">Auto-submit after this. 0 = off</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-5">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="shuffle" defaultChecked={shuffle} className="h-4 w-4 accent-brand-600" />
            Random questions
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="shuffleOptions" defaultChecked={shuffleOptions} className="h-4 w-4 accent-brand-600" />
            Randomize answers (A, B, C...)
          </label>
        </div>
        <div className="flex items-center gap-3">
          {status?.ok && (
            <span className="flex items-center gap-1 text-xs font-medium text-emerald-700">
              <CheckCircle2 size={14} /> Saved
            </span>
          )}
          {status?.error && (
            <span className="flex items-center gap-1 text-xs font-medium text-red-600">
              <AlertCircle size={14} /> {status.error}
            </span>
          )}
          <button className="btn-secondary" disabled={pending}>
            <Save size={15} /> {pending ? "Saving..." : "Save settings"}
          </button>
        </div>
      </div>
    </form>
  );
}
