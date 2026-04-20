import { describe, it, expect, vi, beforeEach } from "vitest";
import type { VercelRequest } from "@vercel/node";
import { extractBearerToken, buildContext, requireAdmin } from "./auth.js";
import type { AppContext } from "./auth.js";

// ── extractBearerToken ────────────────────────────────────────────────────────

describe("extractBearerToken", () => {
  it("returns null for undefined header", () => {
    expect(extractBearerToken(undefined)).toBeNull();
  });

  it("returns null for non-Bearer format", () => {
    expect(extractBearerToken("Basic abc123")).toBeNull();
  });

  it("returns the token for a valid Bearer header", () => {
    expect(extractBearerToken("Bearer mytoken123")).toBe("mytoken123");
  });
});

// ── buildContext ──────────────────────────────────────────────────────────────

vi.mock("./supabase.js", () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
    },
  },
}));

import { supabase } from "./supabase.js";

const mockGetUser = supabase.auth.getUser as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
});

function makeReq(
  authorization?: string
): VercelRequest {
  return {
    headers: authorization ? { authorization } : {},
  } as unknown as VercelRequest;
}

describe("buildContext", () => {
  it("returns null when Authorization header is missing", async () => {
    const result = await buildContext(makeReq());
    expect(result).toBeNull();
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  it("returns null when getUser returns an error", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: null },
      error: new Error("invalid token"),
    });
    const result = await buildContext(makeReq("Bearer badtoken"));
    expect(result).toBeNull();
  });

  it("returns null when getUser returns null user", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    const result = await buildContext(makeReq("Bearer sometoken"));
    expect(result).toBeNull();
  });

  it("returns AppContext with user when getUser succeeds", async () => {
    const fakeUser = { id: "user-1", email: "test@example.com" };
    mockGetUser.mockResolvedValue({ data: { user: fakeUser }, error: null });
    const result = await buildContext(makeReq("Bearer validtoken"));
    expect(result).toEqual({ user: fakeUser });
  });
});

// ── requireAdmin ──────────────────────────────────────────────────────────────

function makeCtx(role?: string): AppContext {
  return {
    user: {
      id: "user-1",
      app_metadata: role ? { role } : {},
    },
  } as unknown as AppContext;
}

describe("requireAdmin", () => {
  it("does not throw when user has app_metadata.role === 'admin'", () => {
    expect(() => requireAdmin(makeCtx("admin"))).not.toThrow();
  });

  it("throws GraphQLError with code FORBIDDEN when user has no role", () => {
    expect(() => requireAdmin(makeCtx())).toThrow(
      expect.objectContaining({
        extensions: { code: "FORBIDDEN" },
      })
    );
  });

  it("throws GraphQLError with code FORBIDDEN when user has role 'viewer'", () => {
    expect(() => requireAdmin(makeCtx("viewer"))).toThrow(
      expect.objectContaining({
        extensions: { code: "FORBIDDEN" },
      })
    );
  });
});
