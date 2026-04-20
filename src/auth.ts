import { GraphQLError } from "graphql";
import type { User } from "@supabase/supabase-js";
import type { VercelRequest } from "@vercel/node";
import { supabase } from "./supabase.js";

export type AppContext = {
  user: User;
};

export function extractBearerToken(
  authorizationHeader: string | undefined
): string | null {
  if (!authorizationHeader) return null;
  const parts = authorizationHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") return null;
  return parts[1];
}

export async function buildContext(
  req: VercelRequest
): Promise<AppContext | null> {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) return null;

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;

  return { user: data.user };
}

// Throws GraphQLError with extensions.code 'FORBIDDEN' if user is not admin.
// Admin check: context.user.app_metadata.role === 'admin'
export function requireAdmin(context: AppContext): void {
  if (context.user.app_metadata?.["role"] !== "admin") {
    throw new GraphQLError("Forbidden", {
      extensions: { code: "FORBIDDEN" },
    });
  }
}
