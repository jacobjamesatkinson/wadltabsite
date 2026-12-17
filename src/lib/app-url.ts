/**
 * Public base URL including the scheme (Better Auth requires one). Prefer BETTER_AUTH_URL:
 * it is read at runtime, while NEXT_PUBLIC_ values are fixed when the app is built.
 */
export function appBaseUrl(): string {
  const raw = (
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  if (/^https?:\/\//i.test(raw)) return raw;
  return raw.includes("localhost") || raw.startsWith("127.")
    ? `http://${raw}`
    : `https://${raw}`;
}
