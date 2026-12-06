import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/lib/auth";
import { countInboxNeedsAction } from "@/lib/inbox-feed";

export default async function ApplicationLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const pendingInbox = await countInboxNeedsAction(user.id);

  return (
    <AppShell
      user={{ name: user.name, email: user.email }}
      pendingInbox={pendingInbox}
    >
      {children}
    </AppShell>
  );
}
