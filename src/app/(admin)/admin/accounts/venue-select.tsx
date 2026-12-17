"use client";

import { Select } from "antd";

export type VenueOpt = { id: string; name: string };

/** Which venue a head adjudicator is limited to; "" = every venue. */
export function VenueSelect({
  id,
  venues,
  value,
  onChange,
}: {
  id?: string;
  venues: VenueOpt[];
  value: string;
  onChange: (venueId: string) => void;
}) {
  return (
    <Select
      id={id}
      aria-label="Venue"
      className="w-full"
      value={value}
      onChange={onChange}
      showSearch={{ optionFilterProp: "label" }}
      options={[
        { value: "", label: "All venues" },
        ...venues.map((v) => ({ value: v.id, label: v.name })),
      ]}
    />
  );
}
