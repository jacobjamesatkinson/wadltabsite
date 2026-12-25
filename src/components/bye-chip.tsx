import { Tag } from "@/components/antd";

/** Marks the empty side of a bye. */
export function ByeChip() {
  return (
    <Tag
      className="me-0! py-px! leading-4!"
      style={{
        backgroundColor: "#f5f5f5",
        borderColor: "transparent",
        color: "#1f1d14",
      }}
    >
      BYE
    </Tag>
  );
}
