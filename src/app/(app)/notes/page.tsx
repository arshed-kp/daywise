import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { Notebook, type NotebookNote } from "@/components/notes/Notebook";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Notes"
};

export default async function NotesPage() {
  const user = await requireUser();
  const notes = await db.note.findMany({
    where: { userId: user.id },
    orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }]
  });

  const serialized: NotebookNote[] = notes.map((n) => ({
    id: n.id,
    title: n.title,
    content: n.content,
    pinned: n.pinned,
    noteDate: n.noteDate,
    noteTime: n.noteTime,
    type: n.type,
    updatedAt: n.updatedAt
  }));

  return (
    <div className="page-shell">
      <PageHeader
        title="Notes"
        description="Keep useful details close without turning them into mental noise."
      />
      <Notebook notes={serialized} />
    </div>
  );
}