"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createSession, destroySession, getSession } from "@/lib/session";
import { loginSchema, registerSchema } from "@/lib/validators";

export type AuthState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
} | null;

export type ActionResult = {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export async function registerAction(
  _state: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword")
  });

  if (!parsed.success) {
    return {
      error: "Please check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const existing = await db.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true }
  });

  if (existing) {
    return {
      error: "An account with this email already exists.",
      fieldErrors: { email: ["Use a different email or sign in."] }
    };
  }

  try {
    const passwordHash = await hashPassword(parsed.data.password);
    const user = await db.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash
      }
    });

    await createSession({ userId: user.id, email: user.email });
  } catch {
    return { error: "Could not create your account. Please try again." };
  }

  redirect("/dashboard");
}

export async function loginAction(
  _state: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password")
  });

  if (!parsed.success) {
    return {
      error: "Enter a valid email and password.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const user = await db.user.findUnique({
    where: { email: parsed.data.email }
  });

  if (!user) {
    return { error: "Invalid email or password." };
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    return { error: "Invalid email or password." };
  }

  await createSession({ userId: user.id, email: user.email });
  redirect("/dashboard");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

export async function deleteAccountAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const confirm = String(formData.get("confirm") || "");
  if (confirm !== "DELETE") {
    return { ok: false, message: "Please type DELETE to confirm." };
  }

  await db.user.delete({ where: { id: user.id } });
  await destroySession();
  redirect("/login");
}

async function requireApiUser() {
  const session = await getSession();
  if (!session) return null;
  return { id: session.userId, email: session.email };
}
