export type VenueOpt = { id: string; name: string };

/** Which venue a head adjudicator is limited to; "" = every venue. */
export function VenueSelect({
  venues,
  value,
  onChange,
}: {
  venues: VenueOpt[];
  value: string;
  onChange: (venueId: string) => void;
}) {
  return (
    <select
      aria-label="Venue"
      className="flex h-8 w-full rounded-lg border px-2 text-sm"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">All venues</option>
      {venues.map((v) => (
        <option key={v.id} value={v.id}>
          {v.name}
        </option>
      ))}
    </select>
  );
}
