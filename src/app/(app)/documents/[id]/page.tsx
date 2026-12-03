import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { differenceInCalendarDays, startOfDay } from "date-fns";
import {
  ArrowLeft,
  CalendarClock,
  Download,
  ExternalLink,
  FileText,
  HardDrive,
  Tags
} from "lucide-react";
import {
  deleteDocumentAction,
  extractDocumentTextAction,
  updateDocumentAction
} from "@/actions/documents";
import { DocumentPreview } from "@/components/documents/document-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, formatDateTime, toDateInputValue } from "@/lib/dates";
import { bytesToSize } from "@/lib/utils";

const categories = [
  "Identity",
  "Insurance",
  "Bills",
  "Bank",
  "Certificates",
  "Medical",
  "Tax",
  "Other"
];

export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const user = await requireUser();
  const { id } = await params;
  const document = await db.document.findFirst({
    where: { id, userId: user.id },
    select: { title: true }
  });
  return { title: document?.title ?? "Document" };
}

export default async function DocumentDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const document = await db.document.findFirst({ where: { id, userId: user.id } });
  if (!document) notFound();

  const tags = document.tags
    ? document.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
    : [];
  const daysUntilExpiry = document.expiryDate
    ? differenceInCalendarDays(document.expiryDate, startOfDay(new Date()))
    : null;
  const canExtract =
    document.mimeType.startsWith("image/") ||
    document.mimeType.startsWith("text/") ||
    document.mimeType === "application/pdf";

  return (
    <div className="page-shell">
      <PageHeader title={document.title} description={`${document.category} · ${document.fileName}`}>
        <Button variant="outline" asChild>
          <Link href="/documents">
            <ArrowLeft className="h-4 w-4" />
            All documents
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <a href={`/api/documents/${document.id}/file?download=1`}>
            <Download className="h-4 w-4" />
            Download
          </a>
        </Button>
        <FormDialog
          triggerLabel="Edit"
          triggerIcon="pencil"
          title="Edit document details"
          description="Update the title, category, expiry date or tags."
          action={updateDocumentAction}
          submitLabel="Save details"
        >
          <input type="hidden" name="id" value={document.id} />
          <div className="space-y-2">
            <Label htmlFor="edit-document-title">Title</Label>
            <Input
              id="edit-document-title"
              name="title"
              defaultValue={document.title}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select name="category" defaultValue={document.category}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-document-expiry">Expiry date</Label>
              <Input
                id="edit-document-expiry"
                name="expiryDate"
                type="date"
                defaultValue={toDateInputValue(document.expiryDate)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-document-tags">Tags</Label>
            <Input
              id="edit-document-tags"
              name="tags"
              defaultValue={document.tags ?? ""}
              placeholder="personal, 2026"
            />
          </div>
        </FormDialog>
        <ConfirmDelete
          action={deleteDocumentAction}
          id={document.id}
          label="Delete"
          title="Delete this document?"
          description="The file and its extracted text will be removed permanently."
        />
      </PageHeader>

      {daysUntilExpiry !== null && daysUntilExpiry <= 30 ? (
        <div
          className={
            daysUntilExpiry < 0
              ? "mb-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
              : "mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
          }
        >
          <p className="flex items-center gap-2 font-medium">
            <CalendarClock className="h-4 w-4" />
            {daysUntilExpiry < 0
              ? `This document expired ${Math.abs(daysUntilExpiry)} day${Math.abs(daysUntilExpiry) === 1 ? "" : "s"} ago.`
              : daysUntilExpiry === 0
                ? "This document expires today."
                : `This document expires in ${daysUntilExpiry} day${daysUntilExpiry === 1 ? "" : "s"}.`}
          </p>
          <p className="mt-1 text-xs">
            Open the inbox to approve a reminder one week before expiry, or update the date
            after renewing it.
          </p>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex-row items-start justify-between space-y-0">
              <div>
                <CardTitle>Preview</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  Served privately through your signed-in session.
                </p>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <a href={`/api/documents/${document.id}/file`} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open
                </a>
              </Button>
            </CardHeader>
            <CardContent>
              <DocumentPreview
                id={document.id}
                mimeType={document.mimeType}
                title={document.title}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between space-y-0">
              <div>
                <CardTitle>Extracted text</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  PDFs and text files are indexed on upload. Images can be scanned with OCR.
                </p>
              </div>
              {canExtract ? (
                <FormDialog
                  triggerLabel={document.textContent ? "Re-extract" : "Extract text"}
                  triggerIcon="scan"
                  title="Extract text from this document"
                  description={
                    document.mimeType.startsWith("image/")
                      ? "Image OCR may take a moment. Language data is cached locally after the first run."
                      : "DAYWISE will read the file locally and save the extracted text for search."
                  }
                  action={extractDocumentTextAction}
                  submitLabel="Extract text"
                  pendingLabel="Reading..."
                >
                  <input type="hidden" name="id" value={document.id} />
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    The original file is not changed. Extracted text is used for search and
                    document summaries.
                  </p>
                </FormDialog>
              ) : null}
            </CardHeader>
            <CardContent>
              {document.textContent ? (
                <>
                  <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-xl border bg-muted/20 p-4 text-xs leading-relaxed text-slate-700">
                    {document.textContent}
                  </pre>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {document.textContent.length.toLocaleString()} extracted characters.
                  </p>
                </>
              ) : (
                <div className="flex flex-col items-center rounded-xl border border-dashed bg-muted/30 px-5 py-8 text-center">
                  <FileText className="h-6 w-6 text-muted-foreground" />
                  <p className="mt-2 text-sm font-medium text-navy-950">No text extracted yet</p>
                  <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                    {canExtract
                      ? "Use Extract text to read this file and make its contents searchable."
                      : "Text extraction is not available for this file type. You can still preview or download the original."}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <DetailRow label="Category" value={document.category} />
              <DetailRow label="Uploaded" value={formatDateTime(document.createdAt)} />
              <DetailRow label="File type" value={document.mimeType} />
              <DetailRow
                label="Size"
                value={bytesToSize(document.size)}
                icon={<HardDrive className="h-3.5 w-3.5" />}
              />
              <DetailRow
                label="Expiry"
                value={document.expiryDate ? formatDate(document.expiryDate) : "Not set"}
              />
              {daysUntilExpiry !== null ? (
                <Badge variant={daysUntilExpiry < 0 ? "rose" : daysUntilExpiry <= 30 ? "amber" : "green"}>
                  {daysUntilExpiry < 0
                    ? `Expired ${Math.abs(daysUntilExpiry)}d ago`
                    : daysUntilExpiry === 0
                      ? "Expires today"
                      : `${daysUntilExpiry} days remaining`}
                </Badge>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Tags className="h-4 w-4 text-blue-600" />
                Tags
              </CardTitle>
            </CardHeader>
            <CardContent>
              {tags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => (
                    <Badge key={tag} variant="muted">
                      {tag}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No tags yet. Edit the document to add a few searchable labels.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="border-blue-100 bg-blue-50/50">
            <CardContent className="pt-5 text-xs leading-relaxed text-slate-600">
              <p className="font-medium text-navy-900">Private by default</p>
              <p className="mt-1">
                This file is stored under your user folder and only served to your account.
                Nothing is uploaded to an external document service.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function DetailRow({
  label,
  value,
  icon
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b pb-3 last:border-0 last:pb-0">
      <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
      <span className="flex min-w-0 items-center gap-1.5 text-right text-xs font-medium text-navy-950">
        {icon}
        <span className="break-all">{value}</span>
      </span>
    </div>
  );
}
