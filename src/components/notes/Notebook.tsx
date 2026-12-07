"use client";

import { useMemo, useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarDays,
  Lightbulb,
  ListChecks,
  Notebook as NotebookIcon,
  Pin,
  PinOff,
  Search,
  Star,
  StickyNote,
  Users
} from "lucide-react";
import {
  createNoteAction,
  deleteNoteAction,
  getNotesAction,
  toggleNotePinAction,
  updateNoteAction
} from "@/actions/notes";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TodaysPlan } from "@/components/notes/TodaysPlan";
import { formatDate } from "@/lib/dates";
import { useDebouncedValue } from "@/lib/use-debounced";
import { cn } from "@/lib/utils";

type NoteType = "general" | "event" | "meeting" | "idea" | "important";

const noteTypes: Record<NoteType, { label: string; icon: typeof StickyNote }> = {
  general: { label: "General", icon: StickyNote },
  event: { label: "Event", icon: CalendarDays },
  meeting: { label: "Meeting", icon: Users },
  idea: { label: "Idea", icon: Lightbulb },
  important: { label: "Important", icon: Star }
};

export type NotebookNote = {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  noteDate: string | null;
  noteTime: string | null;
  type: string;
  updatedAt: Date;
};

export function Notebook({ notes: initialNotes }: { notes: NotebookNote[] }) {
  const [tab, setTab] = useState<"notes" | "todo">("todo");
  const [notes, setNotes] = useState(initialNotes);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [editing, setEditing] = useState<NotebookNote | null>(null);
  const [savedMsg, setSavedMsg] = useState(false);
  const [showDate, setShowDate] = useState(false);
  const [moreNotes, setMoreNotes] = useState(false);

  useEffect(() => {
    setNotes(initialNotes);
  }, [initialNotes]);

  const filtered = useMemo(() => {
    return [...notes]
      .filter((n) => (debouncedSearch ? n.title.toLowerCase().includes(debouncedSearch.toLowerCase()) : true))
      .filter((n) => (typeFilter !== "all" ? n.type === typeFilter : true))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.getTime() - a.updatedAt.getTime());
  }, [notes, debouncedSearch, typeFilter]);

  const handleSuccess = async () => {
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 4000);
    const data = await getNotesAction();
    setNotes(data as NotebookNote[]);
    setShowDate(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("todo")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-t-xl px-4 py-2 text-sm transition-colors",
            tab === "todo"
              ? "bg-yellow-100 font-bold text-yellow-800 shadow-sm"
              : "bg-muted/40 text-muted-foreground hover:bg-muted"
          )}
        >
          <ListChecks className="h-4 w-4" />
          Today&apos;s To-Do
        </button>
        <button
          type="button"
          onClick={() => setTab("notes")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-t-xl px-4 py-2 text-sm transition-colors",
            tab === "notes"
              ? "bg-yellow-100 font-bold text-yellow-800 shadow-sm"
              : "bg-muted/40 text-muted-foreground hover:bg-muted"
          )}
        >
          <NotebookIcon className="h-4 w-4" />
          My Notes
        </button>
      </div>

      <AnimatePresence mode="wait">
        {tab === "notes" ? (
          <motion.div
            key="notes"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="grid gap-5 lg:grid-cols-[370px_1fr]"
          >
            <Card className="h-fit border-yellow-200 bg-[#FAF8F3]">
              <CardContent className="space-y-4 pt-5">
                <p className="text-sm font-semibold text-navy-950">Write a note</p>
                <ActionForm
                  action={createNoteAction}
                  submitLabel="Save note"
                  pendingLabel="Saving..."
                  footerClassName="justify-start"
                  onSuccess={handleSuccess}
                >
                  <div className="space-y-2">
                    <Label htmlFor="note-title">Title</Label>
                    <Input id="note-title" name="title" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="note-content">Write your note</Label>
                    <Textarea
                      id="note-content"
                      name="content"
                      className="min-h-[160px] bg-[repeating-linear-gradient(transparent,transparent_27px,rgba(0,0,0,0.06)_28px)] leading-7"
                      required
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setMoreNotes((v) => !v)}
                    className="text-[11px] font-medium text-primary hover:underline"
                  >
                    {moreNotes ? "Fewer options" : "More options"}
                  </button>
                  {moreNotes ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="note-has-date"
                          checked={showDate}
                          onChange={(e) => setShowDate(e.target.checked)}
                          className="h-3.5 w-3.5"
                        />
                        <Label htmlFor="note-has-date" className="text-[11px] font-normal">
                          Add a date
                        </Label>
                      </div>
                      {showDate ? (
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="note-date">Date</Label>
                            <Input id="note-date" name="noteDate" type="date" />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="note-time">Time</Label>
                            <Input id="note-time" name="noteTime" type="time" />
                          </div>
                        </div>
                      ) : (
                        <>
                          <input type="hidden" name="noteDate" value="" />
                          <input type="hidden" name="noteTime" value="" />
                        </>
                      )}
                      <div className="space-y-2">
                        <Label>Type</Label>
                        <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1">
                          {Object.entries(noteTypes).map(([key, cfg]) => {
                            const Icon = cfg.icon;
                            return (
                              <label
                                key={key}
                                className={cn(
                                  "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                                  "border-slate-200 text-slate-600 hover:bg-muted",
                                  "has-[:checked]:border-yellow-400 has-[:checked]:bg-yellow-100 has-[:checked]:text-yellow-800"
                                )}
                              >
                                <input type="radio" name="type" value={key} defaultChecked={key === "general"} className="sr-only" />
                                <Icon className="h-3 w-3" />
                                {cfg.label}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input type="checkbox" name="pinned" id="note-pinned" className="h-3.5 w-3.5" />
                        <Label htmlFor="note-pinned" className="text-[11px] font-normal">
                          Pin to top
                        </Label>
                      </div>
                    </div>
                  ) : (
                    <>
                      <input type="hidden" name="type" value="general" />
                      <input type="hidden" name="pinned" value="" />
                      <input type="hidden" name="noteDate" value="" />
                      <input type="hidden" name="noteTime" value="" />
                    </>
                  )}
                </ActionForm>
                {savedMsg ? (
                  <p className="text-[11px] font-medium text-emerald-600">
                    Saved!
                  </p>
                ) : null}
              </CardContent>
            </Card>

            <div className="space-y-4">
              {notes.length > 0 ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search notes"
                    className="h-9 pl-9"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTypeFilter("all")}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11px] font-medium",
                      typeFilter === "all"
                        ? "border-yellow-400 bg-yellow-100 text-yellow-800"
                        : "border-slate-200 text-slate-600 hover:bg-muted"
                    )}
                  >
                    All
                  </button>
                  {Object.entries(noteTypes).map(([key, cfg]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTypeFilter(typeFilter === key ? "all" : key)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] font-medium",
                        typeFilter === key
                          ? "border-yellow-400 bg-yellow-100 text-yellow-800"
                          : "border-slate-200 text-slate-600 hover:bg-muted"
                      )}
                    >
                      {cfg.label}
                    </button>
                  ))}
                </div>
              </div>
              ) : null}

              {filtered.length === 0 ? (
                <Card>
                  <CardContent className="pt-5">
                    <EmptyState
                      icon={StickyNote}
                      title="No notes yet. Write a title and your note on the left."
                      description="Add a note when there is something you want to keep."
                    />
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {filtered.map((note) => {
                    const cfg = noteTypes[(note.type as NoteType)] ?? noteTypes.general;
                    const Icon = cfg.icon;
                    return (
                      <Card
                        key={note.id}
                        className={cn(
                          "relative border-yellow-200 bg-[#FAF8F3] pl-4",
                          "before:absolute before:inset-y-0 before:left-0 before:w-1 before:rounded-l-2xl before:bg-yellow-200/60",
                          note.pinned && "border-yellow-300"
                        )}
                      >
                        <CardContent className="pt-4">
                          <div className="flex items-start gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <Icon className="h-3.5 w-3.5 shrink-0 text-yellow-600" />
                                <p className="truncate text-sm font-semibold text-navy-950">{note.title}</p>
                                {note.pinned ? <Pin className="h-3 w-3 shrink-0 text-yellow-600" /> : null}
                              </div>
                              <p className="mt-0.5 text-[11px] text-muted-foreground">
                                {cfg.label} · Updated {formatDate(note.updatedAt, "d MMM yyyy")}
                              </p>
                              {note.noteDate ? (
                                <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                                  <CalendarDays className="h-3 w-3" />
                                  {formatDate(note.noteDate, "d MMM yyyy")}
                                  {note.noteTime ? ` · ${note.noteTime}` : ""}
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <p className="mt-2 line-clamp-6 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                            {note.content}
                          </p>
                          <div className="mt-3 flex items-center justify-between border-t pt-2">
                            <div className="flex items-center gap-1">
                              <form action={toggleNotePinAction}>
                                <input type="hidden" name="id" value={note.id} />
                                <Button type="submit" variant="ghost" size="sm" className="gap-1 text-muted-foreground">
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
                              <Button variant="ghost" size="sm" onClick={() => setEditing(note)}>
                                Edit
                              </Button>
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
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="todo"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <TodaysPlan />
          </motion.div>
        )}
      </AnimatePresence>

      <Dialog open={!!editing} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit note</DialogTitle>
          </DialogHeader>
          {editing ? (
            <ActionForm
              action={updateNoteAction}
              submitLabel="Save changes"
              pendingLabel="Saving..."
              footerClassName="justify-start"
              onSuccess={() => setEditing(null)}
            >
              <input type="hidden" name="id" value={editing.id} />
              <div className="space-y-2">
                <Label htmlFor="edit-note-title">Title</Label>
                <Input id="edit-note-title" name="title" defaultValue={editing.title} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-note-content">Write your note</Label>
                <Textarea
                  id="edit-note-content"
                  name="content"
                  defaultValue={editing.content}
                  className="min-h-[160px]"
                  required
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="edit-note-date">Date</Label>
                  <Input id="edit-note-date" name="noteDate" type="date" defaultValue={editing.noteDate ?? ""} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-note-time">Time</Label>
                  <Input id="edit-note-time" name="noteTime" type="time" defaultValue={editing.noteTime ?? ""} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Type</Label>
                <select
                  name="type"
                  defaultValue={editing.type}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {Object.entries(noteTypes).map(([key, cfg]) => (
                    <option key={key} value={key}>
                      {cfg.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" name="pinned" id="edit-note-pinned" defaultChecked={editing.pinned} className="h-3.5 w-3.5" />
                <Label htmlFor="edit-note-pinned" className="text-[11px] font-normal">
                  Pin to top
                </Label>
              </div>
            </ActionForm>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}