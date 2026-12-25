export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { cookies } from "next/headers";
import { loadPublicDrawData } from "@/lib/public-draw";
import { PublicDrawListings } from "@/app/public/draw/public-draw-listings";
import { SiteTopBar } from "@/components/site-top-bar";
import { DRAW_PREFS_COOKIE, parseDrawPrefs } from "@/lib/draw-prefs";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const [{ rows, roundMenus }, jar] = await Promise.all([loadPublicDrawData(), cookies()]);
  const prefs = parseDrawPrefs(jar.get(DRAW_PREFS_COOKIE)?.value);

  return (
    <>
    <SiteTopBar />
    <main className="mx-auto w-full max-w-[1800px] space-y-4 p-4 sm:px-6">
      <PublicDrawListings
        rows={rows}
        roundMenus={roundMenus}
        currentRound={sp.round}
        prefs={prefs}
      />
    </main>
    </>
  );
}
