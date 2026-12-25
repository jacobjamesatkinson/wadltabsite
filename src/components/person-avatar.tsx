import Image from "next/image";

/** Ink reaches 4.5:1 on all of these. */
const TINTS = ["#ffe59a", "#d5e6ff", "#e4dbfd", "#cdefd6", "#ffd9cc", "#dcdce2", "#c9edf0", "#fbd5e6"];

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const picked = words.length > 1 ? [words[0]!, words[words.length - 1]!] : words;
  return picked.map((w) => w[0]!.toUpperCase()).join("") || "?";
}

/**
 * A person's photo, or their initials. Each name keeps one colour, so the same person is easy
 * to follow across timeslots. Always sits beside the name, so it is hidden from screen readers.
 */
export function PersonAvatar({
  name,
  photoUrl,
  size = 28,
}: {
  name: string;
  photoUrl?: string | null;
  size?: number;
}) {
  if (photoUrl) {
    return (
      <Image
        src={photoUrl}
        alt=""
        width={size}
        height={size}
        unoptimized
        draggable={false}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  const hash = [...name].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-foreground select-none"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.38)),
        backgroundColor: TINTS[hash % TINTS.length],
      }}
    >
      {initials(name)}
    </span>
  );
}
