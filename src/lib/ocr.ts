import path from "path";
import { mkdir } from "fs/promises";
import { readStoredFile } from "@/lib/storage";

const MAX_OCR_LENGTH = 200_000;

export async function extractImageText(storagePath: string) {
  const buffer = await readStoredFile(storagePath);
  const cachePath = path.join(process.cwd(), "storage", "ocr-cache");
  await mkdir(cachePath, { recursive: true });

  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, { cachePath });

  try {
    const result = await worker.recognize(buffer);
    return result.data.text.slice(0, MAX_OCR_LENGTH).trim() || null;
  } finally {
    await worker.terminate();
  }
}
