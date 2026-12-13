"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, LogIn } from "lucide-react";
import { login } from "../actions/auth";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <div className="page flex justify-center py-16">
      <form action={action} className="card w-full max-w-sm space-y-4 p-7">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
          <p className="muted mt-1">Log in to continue learning.</p>
        </div>
        <div><label className="label">Email</label><input className="input" name="email" type="email" required /></div>
        <div><label className="label">Password</label><input className="input" name="password" type="password" required /></div>
        {state?.error && <p className="flex items-center gap-1.5 text-sm text-red-600"><AlertCircle size={15} />{state.error}</p>}
        <button className="btn w-full" disabled={pending}><LogIn size={16} /> Log in</button>
        <p className="muted text-center">No account? <Link className="font-medium text-brand-600" href="/register">Register</Link></p>
      </form>
    </div>
  );
}
