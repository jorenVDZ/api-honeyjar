import { describe, it, expect } from "vitest";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import handler from "../api/graphql.js";

/** Minimal VercelRequest mock */
function makeReq(
  method: string,
  body: unknown = {},
  headers: Record<string, string> = {}
): VercelRequest {
  return {
    method,
    url: "/api/graphql",
    headers: { "content-type": "application/json", ...headers },
    body,
  } as unknown as VercelRequest;
}

/** Minimal VercelResponse mock — captures status, headers and body */
function makeRes(): VercelResponse & {
  _status: number;
  _body: unknown;
  _headers: Record<string, string | string[]>;
} {
  const res = {
    _status: 200,
    _body: undefined as unknown,
    _headers: {} as Record<string, string | string[]>,

    setHeader(key: string, value: string | string[]) {
      this._headers[key.toLowerCase()] = value;
      return this;
    },
    status(code: number) {
      this._status = code;
      return this;
    },
    send(body: unknown) {
      this._body = body;
      return this;
    },
    end() {
      return this;
    },
    write(_chunk: unknown) {
      return this;
    },
  };
  return res as unknown as VercelResponse & {
    _status: number;
    _body: unknown;
    _headers: Record<string, string | string[]>;
  };
}

describe("api/graphql handler", () => {
  it("POST { health } → 200 with data.health = ok", async () => {
    const req = makeReq("POST", { query: "{ health }" });
    const res = makeRes();

    await handler(req, res);

    expect(res._status).toBe(200);
    const body =
      typeof res._body === "string" ? JSON.parse(res._body) : res._body;
    expect(body).toMatchObject({ data: { health: "ok" } });
  });

  it("OPTIONS → 204 with CORS headers", async () => {
    const req = makeReq("OPTIONS");
    const res = makeRes();

    await handler(req, res);

    expect(res._status).toBe(204);
    expect(res._headers["access-control-allow-origin"]).toBeDefined();
    expect(res._headers["access-control-allow-methods"]).toMatch(/POST/);
    expect(res._headers["access-control-allow-headers"]).toMatch(
      /Content-Type/i
    );
  });

  it("GET → 405", async () => {
    const req = makeReq("GET");
    const res = makeRes();

    await handler(req, res);

    expect(res._status).toBe(405);
  });

  it("CORS headers present on POST response", async () => {
    const req = makeReq("POST", { query: "{ health }" });
    const res = makeRes();

    await handler(req, res);

    expect(res._headers["access-control-allow-origin"]).toBeDefined();
  });
});
