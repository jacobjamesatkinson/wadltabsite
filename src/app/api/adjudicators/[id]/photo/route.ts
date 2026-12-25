import { eq } from "drizzle-orm";
import { db } from "@/db";
import { adjudicatorPhotos } from "@/db/schema";
import { getAuthContext } from "@/lib/auth/session";

/** Signed-in people only: these are photos of people, and no public page shows them. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getAuthContext();
  if (ctx?.status !== "active") return new Response(null, { status: 404 });
  const { id } = await params;
  const [photo] = await db
    .select({ image: adjudicatorPhotos.image })
    .from(adjudicatorPhotos)
    .where(eq(adjudicatorPhotos.adjudicatorId, id));
  if (!photo) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(Buffer.from(photo.image, "base64")), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
