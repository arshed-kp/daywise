import { readStoredFile } from "@/lib/storage";

export async function storedFileResponse(
  request: Request,
  file: { storagePath: string; mimeType: string; fileName: string }
) {
  let buffer: Buffer;
  try {
    buffer = await readStoredFile(file.storagePath);
  } catch {
    return new Response("File not found", { status: 404 });
  }

  const url = new URL(request.url);
  const download = url.searchParams.get("download") === "1";
  const disposition = `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(
    file.fileName
  )}`;
  const total = buffer.length;
  const baseHeaders: Record<string, string> = {
    "Content-Type": file.mimeType,
    "Content-Disposition": disposition,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff"
  };

  const range = request.headers.get("range");
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match) {
      const startValue = match[1] ? Number(match[1]) : null;
      const endValue = match[2] ? Number(match[2]) : null;
      let start = startValue ?? 0;
      let end = endValue ?? total - 1;

      if (startValue === null && endValue !== null) {
        start = Math.max(total - endValue, 0);
        end = total - 1;
      }

      if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${total}` }
        });
      }

      end = Math.min(end, total - 1);
      const chunk = new Uint8Array(buffer.subarray(start, end + 1));
      return new Response(chunk, {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Range": `bytes ${start}-${end}/${total}`,
          "Content-Length": String(chunk.length)
        }
      });
    }
  }

  return new Response(new Uint8Array(buffer), {
    headers: {
      ...baseHeaders,
      "Content-Length": String(total)
    }
  });
}
