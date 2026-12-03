"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { updateNoteAction } from "@/actions/notes";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function NoteEditDialog({
  note
}: {
  note: {
    id: string;
    title: string;
    content: string;
    pinned: boolean;
  };
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit note</DialogTitle>
          <DialogDescription>Update the title or the details inside.</DialogDescription>
        </DialogHeader>
        <ActionForm
          action={updateNoteAction}
          submitLabel="Save changes"
          pendingLabel="Saving..."
          onSuccess={() => setOpen(false)}
          secondaryAction={
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
          }
        >
          <input type="hidden" name="id" value={note.id} />
          <div className="space-y-2">
            <Label htmlFor={`note-title-${note.id}`}>Title</Label>
            <Input
              id={`note-title-${note.id}`}
              name="title"
              defaultValue={note.title}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`note-content-${note.id}`}>Note</Label>
            <Textarea
              id={`note-content-${note.id}`}
              name="content"
              defaultValue={note.content}
              className="min-h-[180px]"
              required
            />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id={`note-pinned-${note.id}`} name="pinned" defaultChecked={note.pinned} />
            <Label htmlFor={`note-pinned-${note.id}`}>Pin this note</Label>
          </div>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
