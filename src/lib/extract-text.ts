import { readStoredFile } from "@/lib/storage";

const MAX_TEXT_LENGTH = 200_000;

export async function extractDocumentText(storagePath: string, mimeType: string) {
  try {
    const buffer = await readStoredFile(storagePath);

    if (
      mimeType === "text/plain" ||
      mimeType === "text/csv" ||
      mimeType.startsWith("text/")
    ) {
      return buffer.toString("utf8").slice(0, MAX_TEXT_LENGTH).trim() || null;
    }

    if (mimeType === "application/pdf") {
      const { extractText } = await import("unpdf");
      const result = await extractText(new Uint8Array(buffer), { mergePages: true });
      return result.text.slice(0, MAX_TEXT_LENGTH).trim() || null;
    }

    return null;
  } catch {
    return null;
  }
}
