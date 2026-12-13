"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { createSession, destroySession } from "@/lib/auth";

export type FormState = { error?: string } | undefined;

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["student", "lecturer"]), // admin cannot self-register
});

function formatAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("MONGODB_URI")) return "Server configuration error: MONGODB_URI is not set.";
  if (msg.includes("AUTH_SECRET")) return "Server configuration error: AUTH_SECRET is not set (16+ chars).";
  if (msg.includes("ServerSelectionError") || msg.includes("ECONNREFUSED") || msg.includes("whitelist") || msg.includes("timed out")) {
    return "Database connection failed. Check MONGODB_URI and allow 0.0.0.0/0 in MongoDB Atlas Network Access.";
  }
  return `Server error: ${msg}`;
}

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password, role } = parsed.data;
  try {
    await connectDB();
    if (await User.exists({ email: email.toLowerCase() })) return { error: "Email already registered" };
    const user = await User.create({ name, email, role, passwordHash: await bcrypt.hash(password, 12) });
    await createSession({ userId: String(user._id), name: user.name, role: user.role });
  } catch (err) {
    return { error: formatAuthError(err) };
  }
  redirect("/dashboard");
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").toLowerCase();
  const password = String(fd.get("password") ?? "");
  try {
    await connectDB();
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return { error: "Invalid email or password" };
    }
    await createSession({ userId: String(user._id), name: user.name, role: user.role });
  } catch (err) {
    return { error: formatAuthError(err) };
  }
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
