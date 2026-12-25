import type { ReactNode } from "react";
import Image from "next/image";

/** A team name with its school's logo in front. */
export function TeamWithLogo({
  logo,
  reserve,
  children,
}: {
  logo: string | null | undefined;
  /** Leave a gap when this team has no logo, so names line up with those that do. */
  reserve: boolean;
  children: ReactNode;
}) {
  if (!logo && !reserve) return <>{children}</>;
  return (
    <span className="flex items-center gap-2">
      <span className="flex size-6 shrink-0">
        {logo ? (
          <Image
            src={logo}
            alt=""
            width={24}
            height={24}
            unoptimized
            className="size-6 object-contain"
          />
        ) : null}
      </span>
      <span>{children}</span>
    </span>
  );
}
