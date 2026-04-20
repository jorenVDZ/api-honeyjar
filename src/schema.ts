import { parse } from "graphql";
import type { DocumentNode } from "graphql";

export const typeDefs: DocumentNode = parse(`
  type Query {
    health: String
  }
`);

export const resolvers: { Query: { health: () => string } } = {
  Query: {
    health: () => "ok",
  },
};
