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
