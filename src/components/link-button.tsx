"use client";

import { Button, type ButtonProps } from "antd";
import { useRouter } from "next/navigation";

/** Ant Design button that is a real link and navigates client-side. */
export function LinkButton({ href, ...props }: ButtonProps & { href: string }) {
  const router = useRouter();
  return (
    <Button
      {...props}
      href={href}
      onMouseEnter={() => router.prefetch(href)}
      onClick={(event) => {
        // Let the browser handle "open in new tab" and similar.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        router.push(href);
      }}
    />
  );
}
