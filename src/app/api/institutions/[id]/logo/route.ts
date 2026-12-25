import { eq } from "drizzle-orm";
import { db } from "@/db";
import { institutionLogos } from "@/db/schema";

/** Public, like the draw it appears on. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [logo] = await db
    .select({ image: institutionLogos.image })
    .from(institutionLogos)
    .where(eq(institutionLogos.institutionId, id));
  if (!logo) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(Buffer.from(logo.image, "base64")), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
