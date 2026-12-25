export type MergeSpeech = {
  ballotId: string;
  speakerId: string | null;
  ghost: boolean;
};

/**
 * True when both speakers appear on the same ballot and neither of those
 * speeches is marked as a duplicate.
 */
export function speakersClashOnBallot(scores: MergeSpeech[], firstId: string, secondId: string) {
  const byBallot = new Map<string, { first: boolean; second: boolean; duplicate: boolean }>();
  for (const score of scores) {
    if (score.speakerId !== firstId && score.speakerId !== secondId) continue;
    const row = byBallot.get(score.ballotId) ?? { first: false, second: false, duplicate: false };
    if (score.speakerId === firstId) row.first = true;
    if (score.speakerId === secondId) row.second = true;
    if (score.ghost) row.duplicate = true;
    byBallot.set(score.ballotId, row);
  }
  return [...byBallot.values()].some((row) => row.first && row.second && !row.duplicate);
}
