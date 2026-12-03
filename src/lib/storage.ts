import { randomUUID } from "crypto";
import path from "path";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const ALLOWED_UPLOAD_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/tiff",
  "text/plain",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
]);

const uploadRoot = path.join(process.cwd(), "storage", "uploads");

export function getUploadRoot() {
  return uploadRoot;
}

export async function saveUploadedFile(file: File, userId: string) {
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Choose a file to upload.");
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File must be smaller than 15 MB.");
  }

  if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
    throw new Error("This file type is not supported.");
  }

  const safeExtension = path
    .extname(file.name)
    .toLowerCase()
    .replace(/[^.a-z0-9]/g, "")
    .slice(0, 12);
  const relativePath = path.join(userId, `${randomUUID()}${safeExtension}`);
  const absolutePath = path.join(uploadRoot, relativePath);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(absolutePath, buffer, { mode: 0o600 });

  return {
    storagePath: relativePath.split(path.sep).join("/"),
    fileName: path.basename(file.name).replace(/[^\w.\-() ]+/g, "_").slice(0, 180),
    mimeType: file.type,
    size: file.size
  };
}

export function resolveStoredFile(relativePath: string) {
  const resolved = path.resolve(uploadRoot, relativePath);
  const rootWithSeparator = `${path.resolve(uploadRoot)}${path.sep}`;
  if (!resolved.startsWith(rootWithSeparator)) {
    throw new Error("Invalid file path.");
  }
  return resolved;
}

export async function readStoredFile(relativePath: string) {
  return readFile(resolveStoredFile(relativePath));
}

export async function deleteStoredFile(relativePath: string) {
  try {
    await unlink(resolveStoredFile(relativePath));
  } catch {
    return;
  }
}
