export type SpeakerRound = {
  debateId: string;
  round: string;
  roundNumber: number;
};

export function formatSpeakerScore(value: number | null) {
  return value == null ? null : value.toFixed(1);
}
