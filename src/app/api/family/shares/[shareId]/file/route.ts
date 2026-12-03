import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { storedFileResponse } from "@/lib/file-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ shareId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { shareId } = await params;
  const share = await db.familyShare.findUnique({
    where: { id: shareId },
    include: {
      familySpace: {
        include: {
          members: { where: { userId: user.id }, select: { id: true } }
        }
      }
    }
  });

  if (
    !share ||
    share.resourceType !== "document" ||
    !share.resourceId ||
    share.familySpace.members.length === 0
  ) {
    return new Response("Not found", { status: 404 });
  }

  const document = await db.document.findUnique({
    where: { id: share.resourceId }
  });
  if (!document) {
    return new Response("File not found", { status: 404 });
  }

  return storedFileResponse(request, document);
}
