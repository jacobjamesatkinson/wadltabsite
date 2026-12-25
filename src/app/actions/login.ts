"use server";

import { z } from "zod";
import { db } from "@/db";
import { action } from "@/lib/action";
import { googleEnabled } from "@/lib/auth/server";
import type { LoginMethod } from "@/lib/auth/login-method";

const emailSchema = z.string().trim().email("Enter a valid email address");

/**
 * Public: which sign-in step to show for an email. Unknown emails get the password step,
 * so this does not reveal that an account is missing.
 */
export const getLoginMethod = action(async (input: string): Promise<{ method: LoginMethod }> => {
  const email = emailSchema.parse(input).toLowerCase();
  const found = await db.query.user.findFirst({
    columns: { loginMethod: true },
    where: (t, { eq }) => eq(t.email, email),
  });
  return { method: googleEnabled && found?.loginMethod === "google" ? "google" : "manual" };
});
