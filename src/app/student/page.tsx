import Link from "next/link";
import { BookOpen, ChevronRight, Compass, GraduationCap } from "lucide-react";
import { connectDB } from "@/lib/db";
import { Course, Enrollment } from "@/lib/models";
import { requireRole } from "@/lib/auth";
import { getCourseState } from "@/lib/progress";
import { enroll } from "../actions/student";

export default async function StudentHome() {
  const s = await requireRole("student");
  await connectDB();
  const enrollments = await Enrollment.find({ student: s.userId }).lean();
  const ids = new Set(enrollments.map((e) => String(e.course)));
  const enrolledCourses = await Course.find({ _id: { $in: [...ids] } }).lean();
  const available = (await Course.find({ published: true }).lean()).filter((c) => !ids.has(String(c._id)));
  const pct = await Promise.all(enrolledCourses.map((c) => getCourseState(s.userId, String(c._id)).then((x) => x.percent)));

  return (
    <div className="page space-y-10">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My learning</h1>
        <p className="muted mt-1">Pick up where you left off.</p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {enrolledCourses.map((c, i) => (
          <Link key={String(c._id)} href={`/student/courses/${c._id}`} className="card group flex flex-col gap-4 transition hover:border-brand-500/40 hover:shadow-md">
            <div className="flex items-start justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><BookOpen size={20} /></span>
              {pct[i] === 100 && <span className="badge bg-emerald-50 text-emerald-700"><GraduationCap size={13} /> Completed</span>}
            </div>
            <div className="flex-1">
              <div className="font-semibold">{c.title}</div>
              <p className="muted mt-1 line-clamp-2">{c.description}</p>
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs text-slate-500"><span>Progress</span><span className="font-medium text-slate-700">{pct[i]}%</span></div>
              <div className="h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${pct[i]}%` }} /></div>
            </div>
            <span className="flex items-center gap-1 text-sm font-medium text-brand-600">Continue <ChevronRight size={16} className="transition group-hover:translate-x-0.5" /></span>
          </Link>
        ))}
        {enrolledCourses.length === 0 && <div className="card muted sm:col-span-2 lg:col-span-3">You are not enrolled in any course yet.</div>}
      </section>

      {available.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 font-semibold"><Compass size={18} /> Browse courses</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {available.map((c) => (
              <div key={String(c._id)} className="card flex items-center gap-4">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{c.title}</div>
                  <div className="muted truncate">{c.description}</div>
                </div>
                <form action={enroll.bind(null, String(c._id))}><button className="btn">Enrol</button></form>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
