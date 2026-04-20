import { ApolloServer, HeaderMap } from "@apollo/server";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { typeDefs, resolvers } from "../src/schema.js";
import { type AppContext, buildContext } from "../src/auth.js";

const server = new ApolloServer<AppContext>({
  typeDefs,
  resolvers,
});

server.startInBackgroundHandlingStartupErrorsByLoggingAndFailingAllRequests();

function setCorsHeaders(res: VercelResponse): void {
  const origin = process.env.CORS_ORIGIN ?? "*";
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
): Promise<void> {
  setCorsHeaders(res);

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).end();
    return;
  }

  const ctx = await buildContext(req);
  if (!ctx) {
    res
      .status(401)
      .setHeader("Content-Type", "application/json")
      .send(JSON.stringify({ errors: [{ message: "Unauthorized" }] }));
    return;
  }

  const headers = new HeaderMap();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value !== undefined) {
      headers.set(key, Array.isArray(value) ? value.join(", ") : value);
    }
  }

  const rawUrl = req.url ?? "";
  const qIdx = rawUrl.indexOf("?");
  const search = qIdx >= 0 ? rawUrl.slice(qIdx) : "";

  const httpResponse = await server.executeHTTPGraphQLRequest({
    httpGraphQLRequest: {
      method: req.method,
      headers,
      search,
      body: req.body,
    },
    context: async () => ctx,
  });

  for (const [key, value] of httpResponse.headers) {
    res.setHeader(key, value);
  }

  // Ensure CORS headers are always present (Apollo must not override them)
  setCorsHeaders(res);

  let httpStatus = httpResponse.status ?? 200;

  if (httpResponse.body.kind === "complete") {
    // Check if the GraphQL response contains any FORBIDDEN errors → HTTP 403
    try {
      const parsed = JSON.parse(httpResponse.body.string) as {
        errors?: Array<{ extensions?: { code?: string } }>;
      };
      if (
        parsed.errors?.some((e) => e.extensions?.code === "FORBIDDEN")
      ) {
        httpStatus = 403;
      }
    } catch {
      // Unparseable body — leave status as-is
    }
    res.status(httpStatus).send(httpResponse.body.string);
  } else {
    res.status(httpStatus);
    for await (const chunk of httpResponse.body.asyncIterator) {
      res.write(chunk);
    }
    res.end();
  }
}
