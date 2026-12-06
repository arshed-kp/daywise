import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { buildInboxFeed } from "@/lib/inbox-feed";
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
  const items = await buildInboxFeed(user.id);
  return <InboxCenter items={items} name={user.name} />;
}