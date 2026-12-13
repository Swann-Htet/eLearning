import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";

export default async function Dashboard() {
  const s = await requireRole();
  redirect(s.role === "student" ? "/student" : "/lecturer");
}
