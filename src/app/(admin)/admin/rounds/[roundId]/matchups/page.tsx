import { redirect } from "next/navigation";

/** Matchups are edited on the draw page; this keeps old links working. */
export default async function MatchupsPage({ params }: { params: Promise<{ roundId: string }> }) {
  const { roundId } = await params;
  redirect(`/admin/rounds/${roundId}/draw`);
}
