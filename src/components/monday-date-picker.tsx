"use client";

import { DatePicker } from "antd";
import dayjs from "dayjs";

/** Date picker that only offers Mondays. The value is an ISO `YYYY-MM-DD` string. */
export function MondayDatePicker({
  value,
  onChange,
  id,
  disabled,
  className,
}: {
  value: string;
  onChange: (isoDate: string) => void;
  id?: string;
  disabled?: boolean;
  className?: string;
}) {
  const selected = value ? dayjs(value) : null;

  return (
    <DatePicker
      id={id}
      value={selected?.isValid() ? selected : null}
      onChange={(date) => {
        if (date) onChange(date.format("YYYY-MM-DD"));
      }}
      disabledDate={(date) => date.day() !== 1}
      format="ddd, D MMM YYYY"
      placeholder="Pick a Monday…"
      allowClear={false}
      inputReadOnly
      showNow={false}
      disabled={disabled}
      className={className ?? "w-full"}
    />
  );
}
