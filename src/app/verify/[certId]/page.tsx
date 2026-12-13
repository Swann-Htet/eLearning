import { Award, CheckCircle2, XCircle } from "lucide-react";
import { connectDB } from "@/lib/db";
import { Certificate } from "@/lib/models";

export default async function Verify({ params }: { params: Promise<{ certId: string }> }) {
  const { certId } = await params;
  await connectDB();
  const c = await Certificate.findOne({ certificateId: certId }).lean();
  if (!c) {
    return (
      <div className="page max-w-lg">
        <div className="card flex items-center gap-3 text-red-600">
          <XCircle size={22} className="shrink-0" />
          <span className="font-medium">Certificate not found or invalid.</span>
        </div>
      </div>
    );
  }
  return (
    <div className="page max-w-lg">
      <div className="card space-y-4 p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Award size={22} />
          </span>
          <div>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
              <CheckCircle2 size={16} /> Valid certificate
            </div>
            <h1 className="text-xl font-bold tracking-tight">{c.courseTitle}</h1>
          </div>
        </div>
        <div className="space-y-1 border-t border-slate-100 pt-4 text-sm text-slate-600">
          <p>
            Awarded to <span className="font-semibold text-slate-900">{c.studentName}</span>
          </p>
          <p>
            Completed on {c.completedAt.toISOString().slice(0, 10)}
            {c.lecturerName ? ` · Instructor: ${c.lecturerName}` : ""}
            {c.institution ? ` · ${c.institution}` : ""}
          </p>
          <p className="text-xs text-slate-400">Certificate ID: {c.certificateId}</p>
        </div>
      </div>
    </div>
  );
}
