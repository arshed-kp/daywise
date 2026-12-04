import type { Metadata } from "next";
import { Pin, PinOff, Plus, StickyNote } from "lucide-react";
import {
  createNoteAction,
  deleteNoteAction,
  toggleNotePinAction
} from "@/actions/notes";
import { NoteEditDialog } from "@/components/notes/note-edit-dialog";
import { TodaysPlan } from "@/components/notes/TodaysPlan";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Textarea } from "@/components/ui/textarea";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/dates";

export const metadata: Metadata = {
  title: "Notes"
};

export default async function NotesPage() {
  const user = await requireUser();
  const notes = await db.note.findMany({
    where: { userId: user.id },
    orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }]
  });

  return (
    <div className="page-shell">
      <PageHeader
        title="Notes"
        description="Keep useful details close without turning them into mental noise."
      />

      <div className="grid gap-5 lg:grid-cols-[370px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-blue-600" />
              New note
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              A thought, reference or detail worth keeping.
            </p>
          </CardHeader>
          <CardContent>
            <ActionForm
              action={createNoteAction}
              submitLabel="Save note"
              pendingLabel="Saving..."
              footerClassName="justify-start"
            >
              <div className="space-y-2">
                <Label htmlFor="note-title">Title</Label>
                <Input id="note-title" name="title" placeholder="Wi-Fi password, gift ideas..." required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="note-content">Note</Label>
                <Textarea
                  id="note-content"
                  name="content"
                  placeholder="Write the details here..."
                  className="min-h-[190px]"
                  required
                />
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="note-pinned" name="pinned" />
                <Label htmlFor="note-pinned">Pin to the top</Label>
              </div>
            </ActionForm>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <TodaysPlan />
          {notes.length === 0 ? (
            <Card>
              <CardContent className="pt-5">
                <EmptyState
                  icon={StickyNote}
                  title="No notes yet"
                  description="Add a note when there is something you want to keep without relying on memory."
                />
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {notes.map((note) => (
                <Card key={note.id} className={note.pinned ? "border-blue-200" : undefined}>
                  <CardHeader className="flex-row items-start justify-between space-y-0 pb-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <CardTitle className="truncate text-base">{note.title}</CardTitle>
                        {note.pinned ? <Pin className="h-3.5 w-3.5 shrink-0 text-blue-600" /> : null}
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Updated {formatDate(note.updatedAt, "d MMM yyyy")}
                      </p>
                    </div>
                    {note.pinned ? <Badge variant="blue">Pinned</Badge> : null}
                  </CardHeader>
                  <CardContent>
                    <p className="line-clamp-6 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                      {note.content}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t pt-3">
                      <div className="flex items-center gap-1">
                        <form action={toggleNotePinAction}>
                          <input type="hidden" name="id" value={note.id} />
                          <Button
                            type="submit"
                            variant="ghost"
                            size="sm"
                            className="gap-1.5 text-muted-foreground"
                          >
                            {note.pinned ? (
                              <>
                                <PinOff className="h-3.5 w-3.5" />
                                Unpin
                              </>
                            ) : (
                              <>
                                <Pin className="h-3.5 w-3.5" />
                                Pin
                              </>
                            )}
                          </Button>
                        </form>
                        <NoteEditDialog
                          note={{
                            id: note.id,
                            title: note.title,
                            content: note.content,
                            pinned: note.pinned
                          }}
                        />
                      </div>
                      <ConfirmDelete
                        action={deleteNoteAction}
                        id={note.id}
                        title="Delete this note?"
                        description="The note will be removed permanently."
                      />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
