import "server-only";
import { NextResponse } from "next/server";
import { AIError } from "./gemini";
import { getSession } from "./supabase/server";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Wraps a route handler: requires a signed-in user and turns thrown errors into JSON. */
export function withUser<Ctx>(
  handler: (
    req: Request,
    ctx: Ctx,
    session: Awaited<ReturnType<typeof getSession>> & { user: NonNullable<Awaited<ReturnType<typeof getSession>>["user"]> },
  ) => Promise<Response>,
) {
  return async (req: Request, ctx: Ctx) => {
    const session = await getSession();
    if (!session.user) return jsonError("Sign in to continue.", 401);
    try {
      return await handler(req, ctx, session as typeof session & { user: NonNullable<typeof session.user> });
    } catch (err) {
      if (err instanceof AIError) return jsonError(err.message, 502);
      console.error(err);
      return jsonError("Something went wrong on the server. Try again.", 500);
    }
  };
}
