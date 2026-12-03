import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function ApplicationLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const pendingInbox = await db.inboxItem.count({
    where: { userId: user.id, status: "pending" }
  });

  return (
    <AppShell
      user={{ name: user.name, email: user.email }}
      pendingInbox={pendingInbox}
    >
      {children}
    </AppShell>
  );
}
