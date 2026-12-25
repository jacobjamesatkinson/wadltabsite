export type PublicDrawRow = {
  id: string;
  /** Not a debate: the affirmative team sits this round out. */
  bye: boolean;
  venue: string;
  venueId: string | null;
  venueAddress: string;
  room: string;
  date: string;
  dateSort: string;
  timeslot: string;
  timeslotSort: number;
  timeslotId: string | null;
  affirmative: string;
  negative: string;
  affirmativeLogo: string | null;
  negativeLogo: string | null;
  /** Institution names for either team in the debate (for filtering). */
  institutions: string[];
  adjudicators: string;
  comments: string;
  divisionId: string;
  divisionName: string;
  divisionSort: number;
  divisionChipColor: string | null;
  roundId: string;
  roundName: string;
  roundNumber: number;
};

export type FilterOption = { id: string; name: string };

export type RoundMenuItem = {
  id: string;
  name: string;
  number: number;
};
