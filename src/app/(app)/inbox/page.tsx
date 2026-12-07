import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildInboxFeed } from "@/lib/inbox-feed";
import { getNotificationSettings } from "@/lib/notification-settings";
import { ClassicInbox } from "@/components/inbox/ClassicInbox";
import { InboxCenter } from "@/components/inbox/InboxCenter";

export const metadata: Metadata = {
  title: "Inbox"
};

export default async function InboxPage({
  searchParams
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const params = await searchParams;
  const newInbox = process.env.NEW_INBOX === "true" && params.view !== "classic";

  if (!newInbox) {
    return <ClassicInbox />;
  }

  const user = await requireUser();
  const [items, settings, resolved] = await Promise.all([
    buildInboxFeed(user.id),
    getNotificationSettings(user.id),
    db.inboxItem.findMany({
      where: { userId: user.id, status: { not: "pending" } },
      orderBy: { updatedAt: "desc" },
      take: 10
    })
  ]);

  return (
    <InboxCenter
      items={items}
      name={user.name}
      settings={settings}
      resolved={resolved.map((r) => ({
        id: r.id,
        title: r.title,
        status: r.status,
        updatedAt: r.updatedAt.toISOString()
      }))}
    />
  );
}