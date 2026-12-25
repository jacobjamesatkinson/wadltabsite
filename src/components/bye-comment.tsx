"use client";

import { Tooltip } from "antd";

/** The comment on a bye row, with an explanation on hover, focus or tap. */
export function ByeComment({ team, round }: { team: string; round: string }) {
  return (
    <Tooltip
      trigger={["hover", "focus"]}
      title={`Bye debates are randomly assigned when there are an odd number of teams in a venue. ${team} will not debate in ${round} and instead will be awarded a default win`}
    >
      <span tabIndex={0} className="cursor-help underline underline-offset-2">
        Bye debate
      </span>
    </Tooltip>
  );
}
