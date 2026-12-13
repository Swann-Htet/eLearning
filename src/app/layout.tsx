import type { Metadata } from "next";
import Link from "next/link";
import { DM_Sans } from "next/font/google";
import { GraduationCap, LayoutDashboard, LogOut } from "lucide-react";
import "./globals.css";
import { getSession } from "@/lib/auth";
import { logout } from "./actions/auth";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans", display: "swap" });

export const metadata: Metadata = {
  title: "LearnHub — E-Learning Platform",
  description: "Courses, quizzes and certificates",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  const initials = s?.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <html lang="en" className={dmSans.variable}>
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur">
          <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                <GraduationCap size={18} />
              </span>
              LearnHub
            </Link>
            <div className="flex items-center gap-2">
              {s ? (
                <>
                  <Link href="/dashboard" className="btn-ghost"><LayoutDashboard size={16} /> Dashboard</Link>
                  <div className="ml-2 flex items-center gap-2 border-l border-slate-200 pl-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">{initials}</span>
                    <div className="hidden leading-tight sm:block">
                      <div className="text-sm font-medium">{s.name}</div>
                      <div className="text-xs capitalize text-slate-500">{s.role}</div>
                    </div>
                    <form action={logout}>
                      <button className="btn-icon" title="Log out" aria-label="Log out"><LogOut size={16} /></button>
                    </form>
                  </div>
                </>
              ) : (
                <>
                  <Link href="/login" className="btn-ghost">Log in</Link>
                  <Link href="/register" className="btn">Get started</Link>
                </>
              )}
            </div>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
