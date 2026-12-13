export type QuestionType = "single" | "multiple" | "truefalse";

export type StoredQuestion = {
  _id: unknown;
  type?: QuestionType;
  text: string;
  options: string[];
  correct?: number[];
  correctIndex?: number;
  points?: number;
};

export const TYPE_LABEL: Record<QuestionType, string> = {
  single: "Single choice",
  multiple: "Multiple choice",
  truefalse: "True / False",
};

export function correctOf(q: StoredQuestion): number[] {
  if (q.correct && q.correct.length) return q.correct;
  return typeof q.correctIndex === "number" ? [q.correctIndex] : [];
}

export const pointsOf = (q: StoredQuestion) => (typeof q.points === "number" ? q.points : 1);

/** All-or-nothing per question: selected set must equal the correct set. */
export function grade(questions: StoredQuestion[], answers: number[][]) {
  let earned = 0;
  let total = 0;
  questions.forEach((q, i) => {
    const pts = pointsOf(q);
    total += pts;
    const want = [...correctOf(q)].sort().join(",");
    const got = [...new Set(answers[i] ?? [])].sort().join(",");
    if (want && want === got) earned += pts;
  });
  const score = total ? Math.round((earned / total) * 100) : 0;
  return { earned, total, score };
}

export function shuffled<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
