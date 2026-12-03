import type { Metadata } from "next";
import { startOfDay } from "date-fns";
import {
  CalendarDays,
  Crown,
  Download,
  ExternalLink,
  FileText,
  ShieldCheck,
  StickyNote,
  UserPlus,
  Users
} from "lucide-react";
import {
  createFamilyShareAction,
  createFamilySpaceAction,
  deleteFamilyShareAction,
  deleteFamilySpaceAction,
  joinFamilySpaceAction,
  leaveFamilySpaceAction
} from "@/actions/family";
import { InviteCode } from "@/components/family/invite-code";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { EmptyState } from "@/components/ui/empty-state";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Textarea } from "@/components/ui/textarea";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/dates";
import { getInitials } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Family"
};

type ShareableDocument = { id: string; title: string; category: string };
type ShareableEvent = { id: string; title: string; start: Date };

function FamilyShareDialog({
  familySpaceId,
  familySpaceName,
  documents,
  events
}: {
  familySpaceId: string;
  familySpaceName: string;
  documents: ShareableDocument[];
  events: ShareableEvent[];
}) {
  return (
    <FormDialog
      triggerLabel="Add share"
      triggerIcon="plus"
      triggerVariant="outline"
      title={`Share with ${familySpaceName}`}
      description="Share one of your documents, an upcoming event, or a note for the family."
      action={createFamilyShareAction}
      submitLabel="Share"
    >
      <input type="hidden" name="familySpaceId" value={familySpaceId} />
      <div className="space-y-2">
        <Label>What are you sharing?</Label>
        <Select name="resourceRef" defaultValue="info">
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="info">Information or note</SelectItem>
            {documents.map((document) => (
              <SelectItem key={document.id} value={`document:${document.id}`}>
                Document · {document.title}
              </SelectItem>
            ))}
            {events.map((event) => (
              <SelectItem key={event.id} value={`event:${event.id}`}>
                Event · {event.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`family-share-title-${familySpaceId}`}>Title</Label>
        <Input
          id={`family-share-title-${familySpaceId}`}
          name="title"
          placeholder="Only needed for information"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`family-share-content-${familySpaceId}`}>Information</Label>
        <Textarea
          id={`family-share-content-${familySpaceId}`}
          name="content"
          placeholder="Only needed for information. Selected documents and events use their own details."
          className="min-h-[90px]"
        />
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Shared documents are served to space members through a private, membership-checked
        route. The original file remains in your account.
      </p>
    </FormDialog>
  );
}

export default async function FamilyPage() {
  const user = await requireUser();
  const now = new Date();

  const [memberships, documents, events] = await Promise.all([
    db.familyMember.findMany({
      where: { userId: user.id },
      include: {
        familySpace: {
          include: {
            owner: { select: { id: true, name: true } },
            members: {
              include: { user: { select: { id: true, name: true, email: true } } },
              orderBy: { joinedAt: "asc" }
            },
            shares: {
              include: { owner: { select: { id: true, name: true } } },
              orderBy: { createdAt: "desc" }
            }
          }
        }
      },
      orderBy: { joinedAt: "desc" }
    }),
    db.document.findMany({
      where: { userId: user.id },
      select: { id: true, title: true, category: true },
      orderBy: { createdAt: "desc" },
      take: 50
    }),
    db.event.findMany({
      where: { userId: user.id, start: { gte: startOfDay(now) } },
      select: { id: true, title: true, start: true },
      orderBy: { start: "asc" },
      take: 50
    })
  ]);

  const spaces = memberships.map((membership) => ({
    membership,
    space: membership.familySpace
  }));
  const uniqueMemberIds = new Set(
    spaces.flatMap(({ space }) => space.members.map((member) => member.userId))
  );
  const totalShares = spaces.reduce((sum, { space }) => sum + space.shares.length, 0);
  const ownedSpaces = spaces.filter(({ space }) => space.ownerId === user.id).length;

  return (
    <div className="page-shell">
      <PageHeader
        title="Family"
        description="A private shared space for selected documents, plans and information."
      >
        <FormDialog
          triggerLabel="Create space"
          triggerIcon="plus"
          title="Create a family space"
          description="You will receive an invite code to share with family members."
          action={createFamilySpaceAction}
          submitLabel="Create space"
        >
          <div className="space-y-2">
            <Label htmlFor="family-space-name">Space name</Label>
            <Input
              id="family-space-name"
              name="name"
              placeholder="Our family, Parents, Home..."
              required
            />
          </div>
        </FormDialog>
        <FormDialog
          triggerLabel="Join with code"
          triggerIcon="login"
          triggerVariant="outline"
          title="Join a family space"
          description="Enter the invite code from the space owner."
          action={joinFamilySpaceAction}
          submitLabel="Join space"
        >
          <div className="space-y-2">
            <Label htmlFor="family-invite-code">Invite code</Label>
            <Input
              id="family-invite-code"
              name="inviteCode"
              placeholder="A1B2C3D4"
              className="font-mono uppercase tracking-widest"
              maxLength={20}
              required
            />
          </div>
        </FormDialog>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Family spaces"
          value={String(spaces.length)}
          hint={`${ownedSpaces} created by you`}
          icon={Users}
          tone="blue"
        />
        <StatCard
          label="People"
          value={String(uniqueMemberIds.size)}
          hint="Across all of your spaces"
          icon={UserPlus}
          tone="navy"
        />
        <StatCard
          label="Shared items"
          value={String(totalShares)}
          hint="Documents, events and information"
          icon={ShieldCheck}
          tone="green"
        />
        <StatCard
          label="Your role"
          value={ownedSpaces > 0 ? "Owner" : spaces.length > 0 ? "Member" : "—"}
          hint="Owners can remove spaces and any shared item"
          icon={Crown}
          tone="amber"
        />
      </div>

      {spaces.length === 0 ? (
        <Card className="mt-5">
          <CardContent className="pt-5">
            <EmptyState
              icon={Users}
              title="No family space yet"
              description="Create a space and invite family with a code, or join an existing space using its invite code."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="mt-5 space-y-6">
          {spaces.map(({ space }) => {
            const isOwner = space.ownerId === user.id;
            return (
              <div key={space.id} className="space-y-4">
                <Card>
                  <CardHeader className="flex-col gap-4 space-y-0 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="truncate text-lg">{space.name}</CardTitle>
                        <Badge variant={isOwner ? "blue" : "muted"}>
                          {isOwner ? (
                            <>
                              <Crown className="mr-1 h-3 w-3" />
                              Owner
                            </>
                          ) : (
                            "Member"
                          )}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Created {formatDate(space.createdAt, "d MMM yyyy")} ·{" "}
                        {space.members.length} member{space.members.length === 1 ? "" : "s"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <FamilyShareDialog
                        familySpaceId={space.id}
                        familySpaceName={space.name}
                        documents={documents}
                        events={events}
                      />
                      {isOwner ? (
                        <ConfirmDelete
                          action={deleteFamilySpaceAction}
                          id={space.id}
                          label="Delete space"
                          title="Delete this family space?"
                          description="All memberships and shared items in this space will be removed."
                        />
                      ) : (
                        <FormDialog
                          triggerLabel="Leave"
                          triggerVariant="ghost"
                          triggerSize="sm"
                          title={`Leave ${space.name}?`}
                          description="You will lose access to its shared items until you join again."
                          action={leaveFamilySpaceAction}
                          submitLabel="Leave space"
                        >
                          <input type="hidden" name="familySpaceId" value={space.id} />
                          <p className="text-sm text-muted-foreground">
                            You can rejoin later with a new invite code from the owner.
                          </p>
                        </FormDialog>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {isOwner ? (
                      <div className="max-w-sm">
                        <InviteCode code={space.inviteCode} />
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Ask the space owner for the invite code to add another family member.
                      </p>
                    )}

                    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                      {space.members.map((member) => {
                        const isYou = member.userId === user.id;
                        return (
                          <div
                            key={member.id}
                            className="flex items-center gap-2.5 rounded-xl border bg-muted/10 p-2.5"
                          >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-900 text-[11px] font-semibold text-white">
                              {getInitials(member.user.name)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-medium text-navy-950">
                                {member.user.name}
                                {isYou ? (
                                  <span className="ml-1 font-normal text-muted-foreground">(you)</span>
                                ) : null}
                              </p>
                              <p className="truncate text-[10px] text-muted-foreground">
                                {member.user.email}
                              </p>
                            </div>
                            <Badge variant="outline" className="shrink-0 text-[10px]">
                              {member.role}
                            </Badge>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex-row items-center justify-between space-y-0">
                    <div>
                      <CardTitle className="text-base">Shared with this space</CardTitle>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Only items deliberately shared here appear.
                      </p>
                    </div>
                    <Badge variant="outline">{space.shares.length} items</Badge>
                  </CardHeader>
                  <CardContent>
                    {space.shares.length === 0 ? (
                      <EmptyState
                        icon={ShieldCheck}
                        title="Nothing shared yet"
                        description="Use Add share to publish a document, event or piece of information to this family space."
                      />
                    ) : (
                      <div className="grid gap-3 lg:grid-cols-2">
                        {space.shares.map((share) => {
                          const canDelete =
                            isOwner || share.ownerId === user.id;
                          const Icon =
                            share.resourceType === "document"
                              ? FileText
                              : share.resourceType === "event"
                                ? CalendarDays
                                : StickyNote;

                          return (
                            <div key={share.id} className="rounded-2xl border p-4">
                              <div className="flex items-start gap-3">
                                <div className="rounded-lg bg-blue-50 p-2 text-blue-700">
                                  <Icon className="h-4 w-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <p className="truncate text-sm font-medium text-navy-950">
                                      {share.title}
                                    </p>
                                    <Badge variant="muted" className="text-[10px] capitalize">
                                      {share.resourceType}
                                    </Badge>
                                  </div>
                                  {share.content ? (
                                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                                      {share.content}
                                    </p>
                                  ) : null}
                                  <p className="mt-2 text-[10px] text-muted-foreground">
                                    Shared by {share.owner.name} ·{" "}
                                    {formatDate(share.createdAt, "d MMM yyyy")}
                                  </p>
                                </div>
                                {canDelete ? (
                                  <ConfirmDelete
                                    action={deleteFamilyShareAction}
                                    id={share.id}
                                    title="Remove this shared item?"
                                    description="It will immediately disappear for everyone in the family space."
                                  />
                                ) : null}
                              </div>

                              {share.resourceType === "document" && share.resourceId ? (
                                <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-2.5">
                                  <Button size="sm" variant="outline" asChild>
                                    <a
                                      href={`/api/family/shares/${share.id}/file`}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" />
                                      Open file
                                    </a>
                                  </Button>
                                  <Button size="sm" variant="ghost" asChild>
                                    <a href={`/api/family/shares/${share.id}/file?download=1`}>
                                      <Download className="h-3.5 w-3.5" />
                                      Download
                                    </a>
                                  </Button>
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
