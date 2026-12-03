"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { investmentSchema, watchlistSchema } from "@/lib/validators";
import type { ActionResult } from "@/lib/types";

export async function createInvestmentAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = investmentSchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type") || "Mutual Fund",
    investedAmount: formData.get("investedAmount"),
    currentValue: formData.get("currentValue"),
    units: formData.get("units") || undefined,
    purchaseDate: formData.get("purchaseDate") || undefined,
    notes: formData.get("notes")
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the investment fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  await db.investment.create({ data: { userId: user.id, ...parsed.data } });
  revalidatePath("/investments");
  return { ok: true, message: "Investment added." };
}

export async function updateInvestmentValueAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  const id = String(formData.get("id") || "");
  const currentValue = Number(formData.get("currentValue"));

  if (!id || !Number.isFinite(currentValue) || currentValue < 0) {
    return { ok: false, message: "Enter a valid current value." };
  }

  const result = await db.investment.updateMany({
    where: { id, userId: user.id },
    data: { currentValue }
  });
  if (result.count === 0) return { ok: false, message: "Investment not found." };

  revalidatePath("/investments");
  return { ok: true, message: "Investment value updated." };
}

export async function deleteInvestmentAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.investment.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/investments");
}

export async function createWatchlistItemAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = watchlistSchema.safeParse({
    symbol: formData.get("symbol"),
    name: formData.get("name"),
    targetPrice: formData.get("targetPrice") || undefined,
    notes: formData.get("notes")
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the watchlist fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  await db.watchlistItem.create({ data: { userId: user.id, ...parsed.data } });
  revalidatePath("/investments");
  return { ok: true, message: "Added to watchlist." };
}

export async function deleteWatchlistItemAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.watchlistItem.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/investments");
}
