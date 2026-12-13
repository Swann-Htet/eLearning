import Link from "next/link";
import { BookOpen, ChevronRight, Plus, Users } from "lucide-react";
import { connectDB } from "@/lib/db";
import { Course, Enrollment, Module } from "@/lib/models";
import { requireRole } from "@/lib/auth";
import { createCourse } from "../actions/lecturer";

export default async function LecturerHome() {
  const s = await requireRole("lecturer", "admin");
  await connectDB();
  const courses = await Course.find(s.role === "admin" ? {} : { lecturer: s.userId }).sort({ createdAt: -1 }).lean();
  const ids = courses.map((c) => c._id);
  const [enr, mods] = await Promise.all([
    Enrollment.aggregate([{ $match: { course: { $in: ids } } }, { $group: { _id: "$course", n: { $sum: 1 } } }]),
    Module.aggregate([{ $match: { course: { $in: ids } } }, { $group: { _id: "$course", n: { $sum: 1 } } }]),
  ]);
  const nE = new Map(enr.map((c) => [String(c._id), c.n as number]));
  const nM = new Map(mods.map((c) => [String(c._id), c.n as number]));
  const totalStudents = [...nE.values()].reduce((a, b) => a + b, 0);

  return (
    <div className="page space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Lecturer dashboard</h1>
        <p className="muted mt-1">Manage your courses, content, quizzes and students.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Stat icon={BookOpen} label="Courses" value={courses.length} />
        <Stat icon={Users} label="Enrolled students" value={totalStudents} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="space-y-3">
          <h2 className="font-semibold">Your courses</h2>
          {courses.map((c) => (
            <Link key={String(c._id)} href={`/lecturer/courses/${c._id}`} className="card flex items-center gap-4 transition hover:border-brand-500/40 hover:shadow-md">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><BookOpen size={20} /></span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{c.title}</div>
                <div className="muted">{nM.get(String(c._id)) ?? 0} modules · {nE.get(String(c._id)) ?? 0} students</div>
              </div>
              <span className={`badge ${c.published ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                {c.published ? "Published" : "Draft"}
              </span>
              <ChevronRight size={18} className="text-slate-400" />
            </Link>
          ))}
          {courses.length === 0 && <div className="card muted text-center">No courses yet — create your first one.</div>}
        </section>

        <form action={createCourse} className="card h-fit space-y-3">
          <h2 className="flex items-center gap-2 font-semibold"><Plus size={18} /> New course</h2>
          <div><label className="label">Title</label><input className="input" name="title" required /></div>
          <div><label className="label">Description</label><textarea className="input" rows={3} name="description" /></div>
          <div><label className="label">Institution (shown on certificate)</label><input className="input" name="institution" /></div>
          <button className="btn w-full">Create course</button>
        </form>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof BookOpen; label: string; value: number }) {
  return (
    <div className="card flex items-center gap-4">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><Icon size={20} /></span>
      <div><div className="text-2xl font-bold">{value}</div><div className="muted">{label}</div></div>
    </div>
  );
}
