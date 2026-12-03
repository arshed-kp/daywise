"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { profileSchema, passwordChangeSchema } from "@/lib/validators";

export type ActionResult = {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export async function updateProfileAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = profileSchema.safeParse({
    name: formData.get("name"),
    currency: formData.get("currency")
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  try {
    await db.user.update({
      where: { id: user.id },
      data: {
        name: parsed.data.name,
        currency: parsed.data.currency.toUpperCase()
      }
    });
  } catch {
    return { ok: false, message: "Could not update profile." };
  }

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/money");
  revalidatePath("/investments");
  return { ok: true, message: "Profile updated." };
}

export async function changePasswordAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = passwordChangeSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword")
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const dbUser = await db.user.findUnique({ where: { id: user.id } });
  if (!dbUser) return { ok: false, message: "User not found." };

  const valid = await verifyPassword(parsed.data.currentPassword, dbUser.passwordHash);
  if (!valid) {
    return {
      ok: false,
      message: "Current password is incorrect.",
      fieldErrors: { currentPassword: ["Current password is incorrect."] }
    };
  }

  try {
    const passwordHash = await hashPassword(parsed.data.newPassword);
    await db.user.update({
      where: { id: user.id },
      data: { passwordHash }
    });
  } catch {
    return { ok: false, message: "Could not change password." };
  }

  return { ok: true, message: "Password changed." };
}

export async function updateThemeAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const theme = formData.get("theme");
  if (theme !== "light" && theme !== "dark" && theme !== "system") {
    return { ok: false, message: "Invalid theme selection." };
  }

  const cookieStore = await cookies();
  cookieStore.set("daywise_theme", String(theme), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365
  });

  return { ok: true, message: "Theme updated." };
}