"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { documentMetaSchema } from "@/lib/validators";
import { extractDocumentText } from "@/lib/extract-text";
import { extractImageText } from "@/lib/ocr";
import { deleteStoredFile, saveUploadedFile } from "@/lib/storage";
import type { ActionResult } from "@/lib/types";

function documentPaths(id?: string) {
  revalidatePath("/documents");
  revalidatePath("/dashboard");
  revalidatePath("/inbox");
  if (id) revalidatePath(`/documents/${id}`);
}

export async function uploadDocumentAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = documentMetaSchema.safeParse({
    title: formData.get("title"),
    category: formData.get("category") || "Other",
    expiryDate: formData.get("expiryDate"),
    tags: formData.get("tags")
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the document fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { ok: false, message: "Choose a document file." };
  }

  let stored: Awaited<ReturnType<typeof saveUploadedFile>> | null = null;

  try {
    stored = await saveUploadedFile(file, user.id);
    const textContent = await extractDocumentText(stored.storagePath, stored.mimeType);
    const document = await db.document.create({
      data: {
        userId: user.id,
        title: parsed.data.title,
        category: parsed.data.category,
        expiryDate: parsed.data.expiryDate,
        tags: parsed.data.tags,
        ...stored,
        textContent
      }
    });

    await db.inboxItem.create({
      data: {
        userId: user.id,
        kind: "document",
        title: `Review document: ${document.title}`,
        detail: textContent
          ? "Text was extracted. Confirm the details and expiry date."
          : "Open the document to preview it, extract text or add an expiry reminder.",
        payload: JSON.stringify({ documentId: document.id })
      }
    });

    documentPaths(document.id);
    return { ok: true, message: "Document uploaded." };
  } catch (error) {
    if (stored) await deleteStoredFile(stored.storagePath);
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not upload this document."
    };
  }
}

export async function updateDocumentAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  const id = String(formData.get("id") || "");
  if (!id) return { ok: false, message: "Document not found." };

  const parsed = documentMetaSchema.safeParse({
    title: formData.get("title"),
    category: formData.get("category") || "Other",
    expiryDate: formData.get("expiryDate"),
    tags: formData.get("tags")
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the document fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const result = await db.document.updateMany({
    where: { id, userId: user.id },
    data: {
      title: parsed.data.title,
      category: parsed.data.category,
      expiryDate: parsed.data.expiryDate ?? null,
      tags: parsed.data.tags ?? null
    }
  });

  if (result.count === 0) return { ok: false, message: "Document not found." };

  documentPaths(id);
  return { ok: true, message: "Document details updated." };
}

export async function extractDocumentTextAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  const id = String(formData.get("id") || "");
  if (!id) return { ok: false, message: "Document not found." };

  const document = await db.document.findFirst({ where: { id, userId: user.id } });
  if (!document) return { ok: false, message: "Document not found." };

  try {
    const text = document.mimeType.startsWith("image/")
      ? await extractImageText(document.storagePath)
      : await extractDocumentText(document.storagePath, document.mimeType);

    if (!text) {
      return {
        ok: false,
        message:
          "No readable text was found. This file type may not support text extraction."
      };
    }

    await db.document.update({
      where: { id: document.id },
      data: { textContent: text }
    });

    documentPaths(document.id);
    return { ok: true, message: "Text extracted and saved." };
  } catch {
    return {
      ok: false,
      message:
        "Text extraction failed. Image OCR may need internet access the first time to download language data."
    };
  }
}

export async function deleteDocumentAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  const document = await db.document.findFirst({ where: { id, userId: user.id } });
  if (!document) return;

  await db.document.delete({ where: { id: document.id } });
  await deleteStoredFile(document.storagePath);
  await db.familyShare.deleteMany({
    where: { resourceType: "document", resourceId: document.id }
  });
  revalidatePath("/family");

  const relatedInboxItems = await db.inboxItem.findMany({
    where: { userId: user.id, status: "pending", payload: { contains: document.id } },
    select: { id: true }
  });
  if (relatedInboxItems.length > 0) {
    await db.inboxItem.updateMany({
      where: { id: { in: relatedInboxItems.map((item) => item.id) } },
      data: { status: "dismissed" }
    });
  }

  documentPaths(document.id);
}
