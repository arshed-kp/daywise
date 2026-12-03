"use client";

import { FileText, FolderLock } from "lucide-react";

export function DocumentPreview({
  id,
  mimeType,
  title
}: {
  id: string;
  mimeType: string;
  title: string;
}) {
  if (mimeType.startsWith("image/")) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/documents/${id}/file`}
        alt={title}
        className="max-h-[520px] w-full rounded-xl object-contain"
      />
    );
  }

  if (mimeType === "application/pdf") {
    return (
      <iframe
        src={`/api/documents/${id}/file`}
        title={title}
        className="h-[520px] w-full rounded-xl border-0 bg-white"
      />
    );
  }

  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 px-6 text-center">
      <div className="rounded-2xl bg-blue-50 p-4 text-blue-700">
        {mimeType.startsWith("text/") ? (
          <FileText className="h-8 w-8" />
        ) : (
          <FolderLock className="h-8 w-8" />
        )}
      </div>
      <p className="mt-3 text-sm font-medium text-navy-950">Preview not available</p>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
        Open or download the file to view it. Extracted text, when available, appears below.
      </p>
    </div>
  );
}
