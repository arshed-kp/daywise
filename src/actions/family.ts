"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { format } from "date-fns";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { familyJoinSchema, familyShareSchema, familySpaceSchema } from "@/lib/validators";
import type { ActionResult } from "@/lib/types";

function revalidateFamily() {
  revalidatePath("/family");
  revalidatePath("/dashboard");
}

async function makeInviteCode() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = randomBytes(4).toString("hex").toUpperCase();
    const existing = await db.familySpace.findUnique({
      where: { inviteCode: code },
      select: { id: true }
    });
    if (!existing) return code;
  }
  throw new Error("Could not create a unique invite code. Please try again.");
}

export async function createFamilySpaceAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = familySpaceSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the family space name.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const inviteCode = await makeInviteCode();
  await db.familySpace.create({
    data: {
      name: parsed.data.name,
      inviteCode,
      ownerId: user.id,
      members: {
        create: { userId: user.id, role: "owner" }
      }
    }
  });

  revalidateFamily();
  return { ok: true, message: `Family space created. Invite code: ${inviteCode}` };
}

export async function joinFamilySpaceAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = familyJoinSchema.safeParse({
    inviteCode: String(formData.get("inviteCode") || "").toUpperCase()
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the invite code.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const space = await db.familySpace.findUnique({
    where: { inviteCode: parsed.data.inviteCode }
  });
  if (!space) return { ok: false, message: "No family space uses that invite code." };

  const existing = await db.familyMember.findUnique({
    where: {
      familySpaceId_userId: { familySpaceId: space.id, userId: user.id }
    },
    select: { id: true }
  });
  if (existing) return { ok: false, message: "You are already a member of this space." };

  await db.familyMember.create({
    data: { familySpaceId: space.id, userId: user.id, role: "member" }
  });

  revalidateFamily();
  return { ok: true, message: `Joined ${space.name}.` };
}

export async function leaveFamilySpaceAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  const familySpaceId = String(formData.get("familySpaceId") || "");
  if (!familySpaceId) return { ok: false, message: "Family space not found." };

  const membership = await db.familyMember.findUnique({
    where: { familySpaceId_userId: { familySpaceId, userId: user.id } },
    include: { familySpace: { select: { name: true, ownerId: true } } }
  });
  if (!membership) return { ok: false, message: "You are not a member of this space." };
  if (membership.familySpace.ownerId === user.id) {
    return {
      ok: false,
      message: "The owner cannot leave. Delete the space instead if it is no longer needed."
    };
  }

  await db.familyMember.delete({ where: { id: membership.id } });
  revalidateFamily();
  return { ok: true, message: `Left ${membership.familySpace.name}.` };
}

export async function deleteFamilySpaceAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.familySpace.deleteMany({ where: { id, ownerId: user.id } });
  revalidateFamily();
}

export async function createFamilyShareAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const familySpaceId = String(formData.get("familySpaceId") || "");
  const resourceRef = String(formData.get("resourceRef") || "info");
  if (!familySpaceId) return { ok: false, message: "Choose a family space." };

  const membership = await db.familyMember.findUnique({
    where: { familySpaceId_userId: { familySpaceId, userId: user.id } },
    select: { id: true }
  });
  if (!membership) return { ok: false, message: "You are not a member of this space." };

  if (resourceRef.startsWith("document:")) {
    const documentId = resourceRef.slice("document:".length);
    const document = await db.document.findFirst({
      where: { id: documentId, userId: user.id }
    });
    if (!document) return { ok: false, message: "Choose one of your own documents." };

    await db.familyShare.create({
      data: {
        familySpaceId,
        ownerId: user.id,
        resourceType: "document",
        resourceId: document.id,
        title: document.title,
        content: `${document.category}${
          document.expiryDate ? ` · expires ${format(document.expiryDate, "d MMM yyyy")}` : ""
        }`
      }
    });

    revalidateFamily();
    return { ok: true, message: "Document shared with the family space." };
  }

  if (resourceRef.startsWith("event:")) {
    const eventId = resourceRef.slice("event:".length);
    const event = await db.event.findFirst({
      where: { id: eventId, userId: user.id }
    });
    if (!event) return { ok: false, message: "Choose one of your own events." };

    await db.familyShare.create({
      data: {
        familySpaceId,
        ownerId: user.id,
        resourceType: "event",
        resourceId: event.id,
        title: event.title,
        content: `${format(event.start, "EEE, d MMM yyyy, h:mm a")}${
          event.location ? ` · ${event.location}` : ""
        }`
      }
    });

    revalidateFamily();
    return { ok: true, message: "Event shared with the family space." };
  }

  const parsed = familyShareSchema.safeParse({
    resourceType: "info",
    title: formData.get("title"),
    content: formData.get("content")
  });
  if (!parsed.success || !parsed.data.content) {
    return {
      ok: false,
      message: "Add a title and some information to share.",
      fieldErrors: parsed.success
        ? { content: ["Add some information to share."] }
        : parsed.error.flatten().fieldErrors
    };
  }

  await db.familyShare.create({
    data: {
      familySpaceId,
      ownerId: user.id,
      resourceType: "info",
      title: parsed.data.title,
      content: parsed.data.content
    }
  });

  revalidateFamily();
  return { ok: true, message: "Information shared with the family space." };
}

export async function deleteFamilyShareAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  const share = await db.familyShare.findUnique({
    where: { id },
    include: { familySpace: { select: { ownerId: true } } }
  });
  if (!share) return;
  if (share.ownerId !== user.id && share.familySpace.ownerId !== user.id) return;

  await db.familyShare.delete({ where: { id: share.id } });
  revalidateFamily();
}
