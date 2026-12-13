"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, UserPlus } from "lucide-react";
import { register } from "../actions/auth";

export default function RegisterPage() {
  const [state, action, pending] = useActionState(register, undefined);
  return (
    <div className="page flex justify-center py-16">
      <form action={action} className="card w-full max-w-sm space-y-4 p-7">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Create account</h1>
          <p className="muted mt-1">Start learning or teaching today.</p>
        </div>
        <div><label className="label">Full name</label><input className="input" name="name" required /></div>
        <div><label className="label">Email</label><input className="input" name="email" type="email" required /></div>
        <div><label className="label">Password</label><input className="input" name="password" type="password" placeholder="8+ characters" required /></div>
        <div>
          <label className="label">I am a</label>
          <select className="input" name="role" defaultValue="student">
            <option value="student">Student</option>
            <option value="lecturer">Lecturer</option>
          </select>
        </div>
        {state?.error && <p className="flex items-center gap-1.5 text-sm text-red-600"><AlertCircle size={15} />{state.error}</p>}
        <button className="btn w-full" disabled={pending}><UserPlus size={16} /> Create account</button>
        <p className="muted text-center">Have an account? <Link className="font-medium text-brand-600" href="/login">Log in</Link></p>
      </form>
    </div>
  );
}
