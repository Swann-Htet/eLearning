import Link from "next/link";
import { ArrowRight, Award, ClipboardCheck, FileText, PlayCircle } from "lucide-react";

const features = [
  { icon: FileText, title: "PDF slides", text: "Study lecture slides right in the browser." },
  { icon: PlayCircle, title: "Video lessons", text: "YouTube and Google Drive videos, embedded." },
  { icon: ClipboardCheck, title: "Smart quizzes", text: "Pass each module's quiz to unlock the next." },
  { icon: Award, title: "Certificates", text: "Earn a verifiable certificate on completion." },
];

export default function Home() {
  return (
    <div>
      <section className="bg-ink text-white">
        <div className="page py-20 text-center">
          <span className="badge bg-white/10 text-brand-100">Structured online learning</span>
          <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
            Learn step by step. Prove it with every module.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-slate-300">
            Slides, videos and quizzes in one place. Lecturers set the bar, students unlock progress and earn certificates.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link className="btn" href="/register">Get started <ArrowRight size={16} /></Link>
            <Link className="btn-secondary" href="/login">Log in</Link>
          </div>
        </div>
      </section>
      <section className="page grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {features.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon size={20} /></span>
            <h3 className="mt-3 font-semibold">{title}</h3>
            <p className="muted mt-1">{text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
