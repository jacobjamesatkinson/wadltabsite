/** Shown where a list or table would be. */
export function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg bg-white px-4 py-6 text-sm text-muted-foreground">{children}</p>;
}
