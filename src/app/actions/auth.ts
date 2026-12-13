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

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password, role } = parsed.data;
  await connectDB();
  if (await User.exists({ email: email.toLowerCase() })) return { error: "Email already registered" };
  const user = await User.create({ name, email, role, passwordHash: await bcrypt.hash(password, 12) });
  await createSession({ userId: String(user._id), name: user.name, role: user.role });
  redirect("/dashboard");
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").toLowerCase();
  const password = String(fd.get("password") ?? "");
  await connectDB();
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return { error: "Invalid email or password" };
  }
  await createSession({ userId: String(user._id), name: user.name, role: user.role });
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
