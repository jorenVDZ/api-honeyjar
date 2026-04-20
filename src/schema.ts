import { parse } from "graphql";
import type { DocumentNode } from "graphql";
import type { AppContext } from "./auth.js";
import { requireAdmin } from "./auth.js";

export const typeDefs: DocumentNode = parse(`
  type Query {
    health: String
  }
  type Mutation {
    adminPing: String
  }
`);

export const resolvers: {
  Query: { health: () => string };
  Mutation: { adminPing: (_: unknown, __: unknown, context: AppContext) => string };
} = {
  Query: {
    health: () => "ok",
  },
  Mutation: {
    adminPing: (_: unknown, __: unknown, context: AppContext): string => {
      requireAdmin(context);
      return "pong";
    },
  },
};
