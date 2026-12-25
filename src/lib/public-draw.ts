import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  adjudicatorAssignments,
  adjudicatorProfiles,
  byes,
  competitionTimeslots,
  debates,
  divisions,
  institutions,
  rooms,
  rounds,
  teams,
  user,
  venues,
} from "@/db/schema";
import type { PublicDrawRow, RoundMenuItem } from "@/app/public/draw/types";
import {
  formatDisplayDate,
  formatLocalDate,
  isRosterDay,
  venueDebateDate,
} from "@/lib/roster/dates";
import { panelNames } from "@/lib/adjudicators/roles";
import { loadLogoUrls } from "@/lib/institution-logos";
import { formatTeamDisplayName, teamSearchText } from "@/lib/teams/display-name";
import { formatTimeslotTime } from "@/lib/timeslots/format";

export async function loadPublicDrawData() {
  const publishedRounds = await db
    .select()
    .from(rounds)
    .where(eq(rounds.drawStatus, "published"));
  const publishedIds = publishedRounds.map((r) => r.id);

  const [
    debateRows,
    byeRows,
    venueRows,
    slotRows,
    divisionRows,
    roomRows,
    teamRows,
    institutionRows,
    assignments,
    adjProfiles,
    users,
    logos,
  ] = await Promise.all([
    publishedIds.length
      ? db.select().from(debates).where(inArray(debates.roundId, publishedIds))
      : Promise.resolve([]),
    publishedIds.length
      ? db.select().from(byes).where(inArray(byes.roundId, publishedIds))
      : Promise.resolve([]),
    db.select().from(venues),
    db.select().from(competitionTimeslots),
    db.select().from(divisions),
    db.select().from(rooms),
    db
      .select({
        id: teams.id,
        name: teams.name,
        institutionId: teams.institutionId,
        venueId: teams.venueId,
        timeslotId: teams.timeslotId,
        divisionId: teams.divisionId,
      })
      .from(teams),
    db
      .select({ id: institutions.id, name: institutions.name, shortName: institutions.shortName })
      .from(institutions),
    db.select().from(adjudicatorAssignments),
    db.select().from(adjudicatorProfiles),
    db.select({ id: user.id, name: user.name }).from(user),
    loadLogoUrls(),
  ]);

  const venueMap = new Map(venueRows.map((v) => [v.id, v]));
  const slotMap = new Map(slotRows.map((s) => [s.id, s]));
  const roundMap = new Map(publishedRounds.map((r) => [r.id, r]));
  const divMap = new Map(divisionRows.map((d) => [d.id, d]));
  const roomMap = new Map(roomRows.map((r) => [r.id, r]));
  const teamMap = new Map(teamRows.map((t) => [t.id, t]));
  const institutionMap = new Map(institutionRows.map((i) => [i.id, i]));
  const teamInstitution = new Map(
    teamRows.map((t) => [
      t.id,
      t.institutionId ? institutionMap.get(t.institutionId)?.name ?? null : null,
    ])
  );
  const searchOf = (teamId: string | null, display: string) => {
    const team = teamId ? teamMap.get(teamId) : undefined;
    const institution = team?.institutionId ? institutionMap.get(team.institutionId) : undefined;
    return teamSearchText(display, team, institution);
  };
  const teamLogo = new Map(
    teamRows.map((t) => [t.id, t.institutionId ? logos.get(t.institutionId) : undefined])
  );
  const userName = new Map(users.map((u) => [u.id, u.name]));
  const adjName = new Map(
    adjProfiles.map((a) => [a.id, userName.get(a.userId) ?? a.id])
  );

  const adjsByDebate = new Map<string, Array<{ name: string; role: string }>>();
  for (const a of assignments) {
    const list = adjsByDebate.get(a.debateId) ?? [];
    list.push({ name: adjName.get(a.adjudicatorId) ?? a.adjudicatorId, role: a.role });
    adjsByDebate.set(a.debateId, list);
  }

  const placeFields = (d: {
    roundId: string;
    venueId: string | null;
    timeslotId: string | null;
    divisionId: string | null;
  }) => {
    const slot = d.timeslotId ? slotMap.get(d.timeslotId) : undefined;
    const round = roundMap.get(d.roundId);
    const division = d.divisionId ? divMap.get(d.divisionId) : undefined;
    const venueRow = d.venueId ? venueMap.get(d.venueId) : undefined;
    const venue = venueRow?.name ?? "Unassigned venue";
    // Older imports put roster labels in `address` and left `roster_day` null.
    const addressRaw = venueRow?.address?.trim() || "";
    const rosterDay =
      venueRow?.rosterDay ??
      (isRosterDay(addressRaw) ? addressRaw : null);
    const venueAddress = isRosterDay(addressRaw) ? "" : addressRaw;
    const venueMapUrl = venueRow?.mapUrl?.trim() || "";
    const debateDate = venueDebateDate(round?.date ?? null, rosterDay);
    return {
      venue,
      venueId: d.venueId,
      venueAddress,
      venueMapUrl,
      date: debateDate ? formatDisplayDate(debateDate) : "—",
      dateSort: debateDate ? formatLocalDate(debateDate) : "",
      timeslot: slot ? formatTimeslotTime(slot.startsAt) : "—",
      timeslotSort: slot?.sortOrder ?? 999,
      timeslotId: d.timeslotId,
      divisionId: d.divisionId ?? "unassigned",
      divisionName: d.divisionId ? division?.name ?? "—" : "Unassigned",
      divisionSort: division?.sortOrder ?? 999,
      divisionChipColor: division?.chipColor ?? null,
      roundId: d.roundId,
      roundName: round?.name ?? "—",
      roundNumber: round?.number ?? 0,
    };
  };

  const debateItems: PublicDrawRow[] = debateRows.map((d) => {
    const room = d.roomId ? roomMap.get(d.roomId) : undefined;
    const institutionsForDebate = [
      d.affirmativeTeamId ? teamInstitution.get(d.affirmativeTeamId) : null,
      d.negativeTeamId ? teamInstitution.get(d.negativeTeamId) : null,
    ].filter((name): name is string => Boolean(name));
    return {
      id: d.id,
      bye: false,
      ...placeFields({ ...d, venueId: d.venueId ?? room?.venueId ?? null }),
      room: room?.identifier ?? "—",
      affirmative: d.affirmativeTeamName ?? "—",
      negative: d.negativeTeamName ?? "—",
      affirmativeLogo: (d.affirmativeTeamId && teamLogo.get(d.affirmativeTeamId)) || null,
      negativeLogo: (d.negativeTeamId && teamLogo.get(d.negativeTeamId)) || null,
      institutions: [...new Set(institutionsForDebate)],
      affirmativeSearch: searchOf(d.affirmativeTeamId, d.affirmativeTeamName ?? ""),
      negativeSearch: searchOf(d.negativeTeamId, d.negativeTeamName ?? ""),
      adjudicators: panelNames(adjsByDebate.get(d.id) ?? [], { judgesOnly: true }) || "—",
      comments: d.notes?.trim() || "—",
    };
  });

  // Byes hold no place of their own, so they sit at the team's venue, timeslot and division.
  const byeItems: PublicDrawRow[] = byeRows.flatMap((b) => {
    const team = teamMap.get(b.teamId);
    if (!team) return [];
    const institution = team.institutionId ? institutionMap.get(team.institutionId) : undefined;
    return [
      {
        id: b.id,
        bye: true,
        ...placeFields({
          roundId: b.roundId,
          venueId: team.venueId,
          timeslotId: team.timeslotId,
          divisionId: team.divisionId,
        }),
        room: "",
        affirmative: formatTeamDisplayName(team, institution),
        negative: "Bye",
        affirmativeLogo: teamLogo.get(team.id) ?? null,
        negativeLogo: null,
        institutions: institution ? [institution.name] : [],
        affirmativeSearch: teamSearchText(formatTeamDisplayName(team, institution), team, institution),
        negativeSearch: "",
        adjudicators: "—",
        comments: "Bye debate",
      },
    ];
  });

  const rows = [...debateItems, ...byeItems];

  const roundIdsWithDebates = new Set(rows.map((r) => r.roundId));
  const roundMenus: RoundMenuItem[] = publishedRounds
    .filter((r) => roundIdsWithDebates.has(r.id))
    .map((r) => ({ id: r.id, name: r.name, number: r.number }))
    .sort((a, b) => a.number - b.number);

  const venueOptions = [...new Set(rows.map((r) => r.venue))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }))
    .map((name) => ({ id: name, name }));

  return { rows, roundMenus, venueOptions, publishedRounds };
}
