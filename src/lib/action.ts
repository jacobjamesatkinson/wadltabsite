import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";

/** A failure the user should read. Anything else thrown by an action stays generic. */
export class UserError extends Error {}

const CODE_MESSAGES: Record<string, string> = {
  UNAUTHORIZED: "Your session has ended — sign in again",
  FORBIDDEN: "You do not have permission to do that",
  NOT_FOUND: "That no longer exists — refresh the page and try again",
  INVALID_TOKEN: "This link is no longer valid — ask for a new one",
};

/** The message to show for a caught error; unexpected errors are logged and kept generic. */
export function userMessage(err: unknown): string {
  if (err instanceof UserError) return CODE_MESSAGES[err.message] ?? err.message;
  if (err instanceof ZodError) return err.issues[0]?.message ?? "Check the form and try again";
  console.error(err);
  return "Something went wrong. Please try again.";
}

/**
 * Wrap every exported server action: Next.js masks thrown messages in production, so
 * failures are returned as `{ error }`. Goes outside `atomic`, which needs the throw to
 * roll back. Inside another action call the unwrapped function, so failures still throw.
 */
export function action<Args extends unknown[], Result>(
  fn: (...args: Args) => Promise<Result>
): (...args: Args) => Promise<Result | { error: string }> {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (err) {
      unstable_rethrow(err); // redirect() and notFound()
      return { error: userMessage(err) };
    }
  };
}

/** Client side: the action's result, or throw its error message. */
export function unwrap<Result>(result: Result): Exclude<Result, { error: string }> {
  if (typeof result === "object" && result !== null && "error" in result) {
    throw new Error(String(result.error));
  }
  return result as Exclude<Result, { error: string }>;
}
