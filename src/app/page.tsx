export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { loadPublicDrawData } from "@/lib/public-draw";
import { PublicDrawListings } from "@/app/public/draw/public-draw-listings";
import { SiteTopBar } from "@/components/site-top-bar";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const { rows, roundMenus } = await loadPublicDrawData();

  return (
    <>
    <SiteTopBar />
    <main className="mx-auto w-full max-w-[1800px] space-y-4 p-4 sm:px-6">
      <PublicDrawListings
        rows={rows}
        roundMenus={roundMenus}
        currentRound={sp.round}
      />
    </main>
    </>
  );
}
