import type { Metadata } from "next";
import Link from "next/link";
import { differenceInCalendarDays, addDays, endOfDay, startOfDay } from "date-fns";
import type { Prisma } from "@prisma/client";
import {
  ArrowRight,
  CalendarClock,
  FileImage,
  FileText,
  FolderLock,
  HardDrive,
  Search,
  Tag
} from "lucide-react";
import { uploadDocumentAction } from "@/actions/documents";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/dates";
import { bytesToSize } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Documents"
};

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

function documentsHref(params: { q?: string; category?: string }) {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.category) search.set("category", params.category);
  const query = search.toString();
  return query ? `/documents?${query}` : "/documents";
}

export default async function DocumentsPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const selectedCategory =
    typeof params.category === "string" && categories.includes(params.category)
      ? params.category
      : "";

  const where: Prisma.DocumentWhereInput = { userId: user.id };
  if (selectedCategory) where.category = selectedCategory;
  if (q) {
    where.OR = [
      { title: { contains: q } },
      { fileName: { contains: q } },
      { tags: { contains: q } },
      { textContent: { contains: q } }
    ];
  }

  const now = new Date();
  const todayStart = startOfDay(now);
  const expiryWindowEnd = endOfDay(addDays(now, 30));

  const [documents, totalCount, expiringCount, categoryGroups, sizeAggregate] =
    await Promise.all([
      db.document.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 100
      }),
      db.document.count({ where: { userId: user.id } }),
      db.document.count({
        where: {
          userId: user.id,
          expiryDate: { not: null, lte: expiryWindowEnd }
        }
      }),
      db.document.groupBy({
        by: ["category"],
        where: { userId: user.id },
        _count: { _all: true }
      }),
      db.document.aggregate({
        where: { userId: user.id },
        _sum: { size: true }
      })
    ]);

  const categoryCount = categoryGroups.length;
  const totalBytes = sizeAggregate._sum.size ?? 0;

  return (
    <div className="page-shell">
      <PageHeader
        title="Documents"
        description="A private, searchable place for the paperwork of life."
      >
        <FormDialog
          triggerLabel="Upload document"
          triggerIcon="upload"
          triggerVariant="default"
          title="Upload a document"
          description="Files stay in private local storage and are only served to your signed-in account."
          action={uploadDocumentAction}
          submitLabel="Upload"
          pendingLabel="Uploading..."
        >
          <div className="space-y-2">
            <Label htmlFor="document-title">Title</Label>
            <Input id="document-title" name="title" placeholder="Passport, insurance policy..." required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select name="category" defaultValue="Other">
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
              <Label htmlFor="document-expiry">Expiry date</Label>
              <Input id="document-expiry" name="expiryDate" type="date" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="document-tags">Tags</Label>
            <Input id="document-tags" name="tags" placeholder="personal, 2026" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="document-file">File</Label>
            <Input
              id="document-file"
              name="file"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.tif,.tiff,.txt,.csv,.doc,.docx"
              required
              className="h-auto py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-xs file:font-medium"
            />
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Maximum 15 MB. PDFs and text files are indexed automatically. Images can be
            scanned with OCR from the document page.
          </p>
        </FormDialog>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Documents"
          value={String(totalCount)}
          hint={`${categoryCount} categor${categoryCount === 1 ? "y" : "ies"} in use`}
          icon={FolderLock}
          tone="navy"
        />
        <StatCard
          label="Expiring soon"
          value={String(expiringCount)}
          hint="Expired or due within 30 days"
          icon={CalendarClock}
          tone={expiringCount > 0 ? "amber" : "green"}
        />
        <StatCard
          label="Private storage"
          value={bytesToSize(totalBytes)}
          hint="Stored locally on this device"
          icon={HardDrive}
          tone="blue"
        />
      </div>

      <Card className="mt-5">
        <CardContent className="p-4">
          <form action="/documents" method="get" className="flex flex-col gap-3 sm:flex-row">
            {selectedCategory ? <input type="hidden" name="category" value={selectedCategory} /> : null}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                name="q"
                defaultValue={q}
                placeholder="Search titles, tags and extracted text..."
                className="pl-9"
              />
            </div>
            <Button type="submit">Search</Button>
            {q || selectedCategory ? (
              <Button type="button" variant="ghost" asChild>
                <Link href="/documents">Clear</Link>
              </Button>
            ) : null}
          </form>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <Button asChild size="sm" variant={selectedCategory ? "ghost" : "secondary"}>
              <Link href={documentsHref({ q })}>All</Link>
            </Button>
            {categories.map((category) => (
              <Button
                key={category}
                asChild
                size="sm"
                variant={selectedCategory === category ? "secondary" : "ghost"}
              >
                <Link href={documentsHref({ q, category })}>{category}</Link>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="mt-5 flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {q || selectedCategory
            ? `${documents.length} matching document${documents.length === 1 ? "" : "s"}`
            : `${documents.length} recent document${documents.length === 1 ? "" : "s"}`}
        </p>
        {q || selectedCategory ? (
          <Badge variant="outline">Filtered</Badge>
        ) : null}
      </div>

      {documents.length === 0 ? (
        <Card className="mt-3">
          <CardContent className="pt-5">
            <EmptyState
              icon={FolderLock}
              title={q || selectedCategory ? "No matching documents" : "No documents yet"}
              description={
                q || selectedCategory
                  ? "Try another search or clear the filters."
                  : "Upload an ID, policy, bill or certificate to keep it searchable and safe."
              }
              action={
                !q && !selectedCategory ? (
                  <FormDialog
                    triggerLabel="Upload your first document"
                    triggerIcon="plus"
                    triggerVariant="outline"
                    title="Upload a document"
                    action={uploadDocumentAction}
                    submitLabel="Upload"
                    pendingLabel="Uploading..."
                  >
                    <div className="space-y-2">
                      <Label htmlFor="empty-document-title">Title</Label>
                      <Input id="empty-document-title" name="title" required />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Category</Label>
                        <Select name="category" defaultValue="Other">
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
                        <Label htmlFor="empty-document-expiry">Expiry date</Label>
                        <Input id="empty-document-expiry" name="expiryDate" type="date" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="empty-document-tags">Tags</Label>
                      <Input id="empty-document-tags" name="tags" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="empty-document-file">File</Label>
                      <Input
                        id="empty-document-file"
                        name="file"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.tif,.tiff,.txt,.csv,.doc,.docx"
                        required
                        className="h-auto py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-xs file:font-medium"
                      />
                    </div>
                  </FormDialog>
                ) : undefined
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {documents.map((document) => {
            const isImage = document.mimeType.startsWith("image/");
            const Icon = isImage ? FileImage : FileText;
            const days = document.expiryDate
              ? differenceInCalendarDays(document.expiryDate, todayStart)
              : null;
            const expiryLabel =
              days === null
                ? null
                : days < 0
                  ? `Expired ${Math.abs(days)}d ago`
                  : days === 0
                    ? "Expires today"
                    : days <= 30
                      ? `Expires in ${days}d`
                      : `Expires ${formatDate(document.expiryDate!)}`;
            const tags = document.tags
              ? document.tags
                  .split(",")
                  .map((tag) => tag.trim())
                  .filter(Boolean)
                  .slice(0, 4)
              : [];

            return (
              <Link
                key={document.id}
                href={`/documents/${document.id}`}
                className="group rounded-2xl border bg-card p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-navy-950">
                      {document.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {document.fileName}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <Badge variant="muted">{document.category}</Badge>
                  {expiryLabel ? (
                    <Badge
                      variant={days !== null && days < 0 ? "rose" : days !== null && days <= 30 ? "amber" : "green"}
                    >
                      {expiryLabel}
                    </Badge>
                  ) : null}
                  {document.textContent ? (
                    <Badge variant="outline">Indexed</Badge>
                  ) : null}
                </div>

                {tags.length > 0 ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                    <Tag className="h-3 w-3" />
                    {tags.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                ) : null}

                {document.textContent ? (
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {document.textContent}
                  </p>
                ) : null}

                <div className="mt-3 flex items-center justify-between border-t pt-2.5 text-[11px] text-muted-foreground">
                  <span>{formatDate(document.createdAt, "d MMM yyyy")}</span>
                  <span>{bytesToSize(document.size)}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
