import {
  createCipheriv,
  createDecipheriv,
  createHash,
  hkdfSync,
  randomBytes,
} from "crypto";

export function generateRawToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function tokenPrefix(raw: string): string {
  return raw.slice(0, 8);
}

const SEALED_PREFIX = "v1.";

function sealingKey() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is required for team links");
  return Buffer.from(hkdfSync("sha256", secret, "", "wadl-team-link", 32));
}

export function isSealed(stored: string): boolean {
  return stored.startsWith(SEALED_PREFIX);
}

/** Encrypt a team token for storage, so admins can re-copy a link without keeping it in plain text. */
export function sealToken(raw: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealingKey(), iv);
  const body = Buffer.concat([cipher.update(raw, "utf8"), cipher.final()]);
  return (
    SEALED_PREFIX +
    Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url")
  );
}

/** Raw token from storage, or null if absent or sealed with a different secret. */
export function openToken(stored: string | null): string | null {
  if (!stored) return null;
  if (!isSealed(stored)) return stored; // saved before encryption was added
  try {
    const data = Buffer.from(stored.slice(SEALED_PREFIX.length), "base64url");
    const decipher = createDecipheriv(
      "aes-256-gcm",
      sealingKey(),
      data.subarray(0, 12)
    );
    decipher.setAuthTag(data.subarray(12, 28));
    return decipher.update(data.subarray(28), undefined, "utf8") + decipher.final("utf8");
  } catch {
    return null;
  }
}
